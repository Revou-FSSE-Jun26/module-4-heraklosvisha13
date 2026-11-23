"""Per-board RBAC for cards: members create/move/comment, only admins edit details or delete."""

DELETE_ERROR = "Only board admins can delete cards"
EDIT_ERROR = "Only board admins can edit card details"
MOVE_ERROR = "Board members can only move cards assigned to themselves"


class TestCardRbac:
    def test_member_cannot_delete_card(self, client, db, card, bob_h):
        res = client.delete(f"/api/cards/{card.id}", headers=bob_h)
        assert res.status_code == 403
        assert res.get_json() == {"error": DELETE_ERROR}
        db.session.refresh(card)
        assert card.deleted_at is None

    def test_admin_can_delete_card(self, client, db, card, alice_h):
        assert client.delete(f"/api/cards/{card.id}", headers=alice_h).status_code == 200
        db.session.refresh(card)
        assert card.deleted_at is not None

    def test_non_member_cannot_delete_card(self, client, card, carol_h):
        assert client.delete(f"/api/cards/{card.id}", headers=carol_h).status_code == 403

    def test_member_cannot_edit_card_details(self, client, db, card, bob, bob_h):
        for body in ({"title": "Edited"}, {"description": "d"}, {"assignee_id": bob.id}, {}):
            res = client.patch(f"/api/cards/{card.id}", json=body, headers=bob_h)
            assert res.status_code == 403, body
            assert res.get_json() == {"error": EDIT_ERROR}
        db.session.refresh(card)
        assert card.title == "Write tests"
        assert card.assignee_id is None

    def test_admin_can_edit_card_details(self, client, card, bob, alice_h):
        res = client.patch(
            f"/api/cards/{card.id}", json={"title": "Edited", "assignee_id": bob.id}, headers=alice_h
        )
        assert res.status_code == 200
        assert res.get_json()["data"]["title"] == "Edited"

    def test_non_member_cannot_edit_card_details(self, client, card, carol_h):
        assert client.patch(f"/api/cards/{card.id}", json={"title": "x"}, headers=carol_h).status_code == 403

    def test_non_member_cannot_move_card(self, client, columns, card, carol_h):
        res = client.patch(
            f"/api/cards/{card.id}/position",
            json={"column_id": columns[1].id, "order": 1000.0},
            headers=carol_h,
        )
        assert res.status_code == 403

    def _move(self, client, card, column, headers):
        return client.patch(
            f"/api/cards/{card.id}/position",
            json={"column_id": column.id, "order": 1500.0},
            headers=headers,
        )

    def test_member_cannot_move_unassigned_card(self, client, db, columns, card, bob_h):
        res = self._move(client, card, columns[1], bob_h)
        assert res.status_code == 403
        assert res.get_json() == {"error": MOVE_ERROR}
        db.session.refresh(card)
        assert card.column_id == columns[0].id

    def test_member_cannot_move_card_assigned_to_other(self, client, db, columns, card, alice, bob_h):
        card.assignee_id = alice.id
        db.session.commit()
        res = self._move(client, card, columns[1], bob_h)
        assert res.status_code == 403
        assert res.get_json() == {"error": MOVE_ERROR}

    def test_member_can_move_own_assigned_card(self, client, db, columns, card, bob, bob_h):
        card.assignee_id = bob.id
        db.session.commit()
        res = self._move(client, card, columns[1], bob_h)
        assert res.status_code == 200
        assert res.get_json()["data"]["column_id"] == columns[1].id

    def test_admin_can_move_any_card(self, client, db, columns, card, bob, alice_h):
        assert self._move(client, card, columns[1], alice_h).status_code == 200  # unassigned
        card.assignee_id = bob.id
        db.session.commit()
        assert self._move(client, card, columns[2], alice_h).status_code == 200  # assigned to another

    def test_member_keeps_create_move_comment(self, client, db, columns, card, bob, bob_h):
        card.assignee_id = bob.id
        db.session.commit()
        created = client.post(f"/api/columns/{columns[0].id}/cards", json={"title": "Mine"}, headers=bob_h)
        assert created.status_code == 201
        moved = client.patch(
            f"/api/cards/{card.id}/position",
            json={"column_id": columns[1].id, "order": 1000.0},
            headers=bob_h,
        )
        assert moved.status_code == 200
        commented = client.post(f"/api/cards/{card.id}/comments", json={"body": "hi"}, headers=bob_h)
        assert commented.status_code == 201

    def test_member_is_admin_on_own_board(self, client, bob_h):
        board = client.post("/api/boards", json={"name": "Bob's"}, headers=bob_h).get_json()["data"]
        col = client.post(f"/api/boards/{board['id']}/columns", json={"name": "Todo"}, headers=bob_h).get_json()["data"]
        card = client.post(f"/api/columns/{col['id']}/cards", json={"title": "t"}, headers=bob_h).get_json()["data"]
        assert client.delete(f"/api/cards/{card['id']}", headers=bob_h).status_code == 200


# ---------------------------------------------------------------------------
# Priority, due date, activity log, review workflow
# ---------------------------------------------------------------------------
from datetime import datetime, timedelta, timezone

import pytest

from app.models import Card, CardActivity, Column, Notification
from conftest import make_card, make_user


@pytest.fixture()
def wf_board(board, alice):
    """Board with To Do / In Progress / Done (alice admin, bob member)."""
    from app.extensions import db as _db

    for col in Column.active().filter_by(board_id=board.id).all():
        col.deleted_at = datetime.now(timezone.utc)
    for index, name in enumerate(("To Do", "In Progress", "Done"), start=1):
        _db.session.add(Column(board_id=board.id, name=name, order=index * 1000.0))
    _db.session.commit()
    return board


@pytest.fixture()
def wf_cols(wf_board):
    return {c.name: c for c in Column.active().filter_by(board_id=wf_board.id).all()}


@pytest.fixture()
def assigned(wf_cols, bob):
    return make_card(wf_cols["In Progress"], title="Ship it", assignee_id=bob.id)


class TestPriorityAndDueDate:
    def test_defaults_to_medium_with_no_review(self, client, columns, alice_h):
        res = client.post(f"/api/columns/{columns[0].id}/cards", json={"title": "New"}, headers=alice_h)
        data = res.get_json()["data"]
        assert res.status_code == 201
        assert data["priority"] == "medium"
        assert data["review_status"] == "none"
        assert data["review_note"] is None
        assert data["is_overdue"] is False

    def test_priority_and_due_date_persist(self, client, columns, alice_h):
        due = (datetime.now(timezone.utc) + timedelta(days=3)).date().isoformat()
        res = client.post(
            f"/api/columns/{columns[0].id}/cards",
            json={"title": "P", "priority": "urgent", "due_date": due},
            headers=alice_h,
        )
        assert res.status_code == 201
        card_id = res.get_json()["data"]["id"]
        got = client.get(f"/api/cards/{card_id}", headers=alice_h).get_json()["data"]
        assert got["priority"] == "urgent"
        assert got["due_date"].startswith(due)
        assert got["is_overdue"] is False

    def test_invalid_priority_is_400(self, client, columns, alice_h):
        res = client.post(
            f"/api/columns/{columns[0].id}/cards", json={"title": "x", "priority": "asap"}, headers=alice_h
        )
        assert res.status_code == 400

    def test_past_due_is_overdue_until_approved_or_done(self, client, db, wf_cols, alice_h, bob):
        past = datetime.now(timezone.utc) - timedelta(days=2)
        card = make_card(wf_cols["To Do"], title="Late", due_date=past)
        assert client.get(f"/api/cards/{card.id}", headers=alice_h).get_json()["data"]["is_overdue"] is True
        card.review_status = "approved"
        db.session.commit()
        assert client.get(f"/api/cards/{card.id}", headers=alice_h).get_json()["data"]["is_overdue"] is False
        card.review_status = "none"
        card.column_id = wf_cols["Done"].id
        db.session.commit()
        assert client.get(f"/api/cards/{card.id}", headers=alice_h).get_json()["data"]["is_overdue"] is False

    def test_member_cannot_change_priority(self, client, card, bob_h):
        res = client.patch(f"/api/cards/{card.id}", json={"priority": "high"}, headers=bob_h)
        assert res.status_code == 403


class TestActivityLog:
    def test_create_update_and_move_are_logged(self, client, wf_cols, alice_h, bob):
        res = client.post(f"/api/columns/{wf_cols['To Do'].id}/cards", json={"title": "Log me"}, headers=alice_h)
        card_id = res.get_json()["data"]["id"]
        client.patch(
            f"/api/cards/{card_id}",
            json={"priority": "high", "due_date": "2030-01-05", "assignee_id": bob.id},
            headers=alice_h,
        )
        client.patch(
            f"/api/cards/{card_id}/position",
            json={"column_id": wf_cols["In Progress"].id, "order": 500.0},
            headers=alice_h,
        )
        log = client.get(f"/api/cards/{card_id}/activities", headers=alice_h)
        assert log.status_code == 200
        entries = log.get_json()["data"]
        assert [e["action"] for e in entries] == [
            "created", "priority_changed", "due_date_changed", "assignee_changed", "moved",
        ]
        assert all(e["actor_name"] == "Alice" for e in entries)
        assert "from medium to high" in entries[1]["detail"]
        assert "Bob" in entries[3]["detail"]
        assert 'from "To Do" to "In Progress"' in entries[4]["detail"]

    def test_non_member_cannot_read_activity(self, client, card, carol_h):
        assert client.get(f"/api/cards/{card.id}/activities", headers=carol_h).status_code == 403


class TestSubmitReview:
    def url(self, card):
        return f"/api/cards/{card.id}/submit-review"

    def test_assignee_submits_and_admin_is_notified(self, client, assigned, alice, bob_h, alice_h):
        res = client.post(self.url(assigned), json={"note": "All done"}, headers=bob_h)
        assert res.status_code == 200
        data = res.get_json()["data"]
        assert data["review_status"] == "in_review"
        assert data["review_note"] == "All done"
        notes = client.get("/api/notifications", headers=alice_h).get_json()["data"]
        assert notes["unread_count"] == 1
        assert notes["items"][0]["type"] == "review_requested"
        actions = [e["action"] for e in client.get(f"/api/cards/{assigned.id}/activities", headers=alice_h).get_json()["data"]]
        assert actions == ["submitted_for_review"]

    def test_note_is_optional(self, client, assigned, bob_h):
        assert client.post(self.url(assigned), json={}, headers=bob_h).status_code == 200

    def test_other_member_cannot_submit(self, client, db, wf_board, assigned, carol, carol_h):
        from conftest import add_member

        add_member(wf_board, carol)
        res = client.post(self.url(assigned), json={}, headers=carol_h)
        assert res.status_code == 403

    def test_admin_may_submit(self, client, assigned, alice_h):
        assert client.post(self.url(assigned), json={}, headers=alice_h).status_code == 200

    def test_cannot_resubmit_while_in_review(self, client, assigned, bob_h):
        client.post(self.url(assigned), json={}, headers=bob_h)
        assert client.post(self.url(assigned), json={}, headers=bob_h).status_code == 400


class TestReviewDecision:
    def url(self, card):
        return f"/api/cards/{card.id}/review"

    def test_member_cannot_review(self, client, assigned, bob_h):
        res = client.post(self.url(assigned), json={"decision": "approve"}, headers=bob_h)
        assert res.status_code == 403

    def test_approve_moves_to_done_and_notifies_assignee(self, client, wf_cols, assigned, alice_h, bob_h):
        res = client.post(self.url(assigned), json={"decision": "approve"}, headers=alice_h)
        assert res.status_code == 200
        data = res.get_json()["data"]
        assert data["review_status"] == "approved"
        assert data["column_id"] == wf_cols["Done"].id
        assert data["completed_at"] is not None
        assert data["is_overdue"] is False
        notes = client.get("/api/notifications", headers=bob_h).get_json()["data"]
        assert [n["type"] for n in notes["items"]] == ["review_approved"]
        entries = client.get(f"/api/cards/{assigned.id}/activities", headers=alice_h).get_json()["data"]
        assert "approved task and marked Done" in [e["detail"] for e in entries]

    def test_approve_places_card_last_in_done(self, client, wf_cols, assigned, alice_h):
        existing = make_card(wf_cols["Done"], title="Old", order=5000.0)
        res = client.post(self.url(assigned), json={"decision": "approve"}, headers=alice_h)
        assert res.get_json()["data"]["order"] == existing.order + 1000.0

    def test_done_match_is_case_insensitive(self, client, db, wf_cols, assigned, alice_h):
        wf_cols["Done"].name = "DONE"
        db.session.commit()
        res = client.post(self.url(assigned), json={"decision": "approve"}, headers=alice_h)
        assert res.get_json()["data"]["column_id"] == wf_cols["Done"].id

    def test_reject_requires_feedback(self, client, assigned, alice_h):
        for body in ({"decision": "reject"}, {"decision": "reject", "feedback": "   "}):
            res = client.post(self.url(assigned), json=body, headers=alice_h)
            assert res.status_code == 400
        assert client.post(self.url(assigned), json={"decision": "maybe"}, headers=alice_h).status_code == 400

    def test_reject_moves_back_and_notifies_assignee(self, client, db, wf_cols, alice_h, bob, bob_h):
        card = make_card(wf_cols["Done"], title="Rushed", assignee_id=bob.id)
        res = client.post(self.url(card), json={"decision": "reject", "feedback": "Add tests"}, headers=alice_h)
        assert res.status_code == 200
        data = res.get_json()["data"]
        assert data["review_status"] == "changes_requested"
        assert data["review_note"] == "Add tests"
        assert data["column_id"] == wf_cols["In Progress"].id
        assert data["completed_at"] is None
        notes = client.get("/api/notifications", headers=bob_h).get_json()["data"]
        assert [n["type"] for n in notes["items"]] == ["review_changes_requested"]
        entries = client.get(f"/api/cards/{card.id}/activities", headers=alice_h).get_json()["data"]
        assert entries[-1]["detail"] == "requested changes: Add tests"

    def test_reject_falls_back_to_to_do(self, client, db, wf_cols, alice_h, bob):
        wf_cols["In Progress"].deleted_at = datetime.now(timezone.utc)
        db.session.commit()
        card = make_card(wf_cols["Done"], title="Back", assignee_id=bob.id)
        res = client.post(self.url(card), json={"decision": "reject", "feedback": "No"}, headers=alice_h)
        assert res.get_json()["data"]["column_id"] == wf_cols["To Do"].id

    def test_changes_requested_allows_resubmit(self, client, assigned, alice_h, bob_h):
        client.post(f"/api/cards/{assigned.id}/review", json={"decision": "reject", "feedback": "Fix"}, headers=alice_h)
        assert client.post(f"/api/cards/{assigned.id}/submit-review", json={"note": "Fixed"}, headers=bob_h).status_code == 200


class TestDoneGate:
    def test_member_cannot_drag_unapproved_card_to_done(self, client, wf_cols, assigned, bob_h):
        res = client.patch(
            f"/api/cards/{assigned.id}/position",
            json={"column_id": wf_cols["Done"].id, "order": 1000.0},
            headers=bob_h,
        )
        assert res.status_code == 403
        assert res.get_json() == {"error": "Tasks must be approved by a board admin before moving to Done"}

    def test_member_can_move_approved_card_to_done(self, client, db, wf_cols, assigned, bob_h):
        assigned.review_status = "approved"
        db.session.commit()
        res = client.patch(
            f"/api/cards/{assigned.id}/position",
            json={"column_id": wf_cols["Done"].id, "order": 1000.0},
            headers=bob_h,
        )
        assert res.status_code == 200

    def test_admin_can_drag_to_done_directly(self, client, wf_cols, assigned, alice_h):
        res = client.patch(
            f"/api/cards/{assigned.id}/position",
            json={"column_id": wf_cols["Done"].id, "order": 1000.0},
            headers=alice_h,
        )
        assert res.status_code == 200

    def test_member_can_move_between_other_columns(self, client, wf_cols, assigned, bob_h):
        res = client.patch(
            f"/api/cards/{assigned.id}/position",
            json={"column_id": wf_cols["To Do"].id, "order": 1000.0},
            headers=bob_h,
        )
        assert res.status_code == 200
