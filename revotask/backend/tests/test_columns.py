"""Per-board RBAC for columns: create/rename/delete are admin only; reorder is open to any member."""
from conftest import add_member, make_board, make_user, auth_headers

ADMIN_ONLY = "Only board admins can manage columns"


class TestColumnRbac:
    def test_member_cannot_create_rename_delete(self, client, board, columns, bob_h):
        responses = [
            client.post(f"/api/boards/{board.id}/columns", json={"name": "New"}, headers=bob_h),
            client.patch(f"/api/columns/{columns[0].id}", json={"name": "X"}, headers=bob_h),
            client.delete(f"/api/columns/{columns[0].id}", headers=bob_h),
        ]
        for res in responses:
            assert res.status_code == 403
            assert res.get_json() == {"error": ADMIN_ONLY}

    def test_member_can_reorder_and_it_persists(self, client, board, columns, bob_h):
        res = client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": 1500.0},
            headers=bob_h,
        )
        assert res.status_code == 200
        assert res.get_json()["data"]["order"] == 1500.0
        detail = client.get(f"/api/boards/{board.id}", headers=bob_h).get_json()["data"]
        assert [c["name"] for c in detail["columns"]] == ["To Do", "Done", "Doing"]
        assert [c["order"] for c in detail["columns"]] == [1000.0, 1500.0, 2000.0]

    def test_member_reorder_does_not_change_admin_order(self, client, board, columns, alice_h, bob_h):
        client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": 1500.0},
            headers=bob_h,
        )
        alice = client.get(f"/api/boards/{board.id}", headers=alice_h).get_json()["data"]
        assert [c["name"] for c in alice["columns"]] == ["To Do", "Doing", "Done"]
        assert [c["order"] for c in alice["columns"]] == [1000.0, 2000.0, 3000.0]

    def test_admin_and_member_keep_independent_orders(self, client, board, columns, alice_h, bob_h):
        url = f"/api/boards/{board.id}/columns/reorder"
        client.patch(url, json={"column_id": columns[2].id, "order": 1500.0}, headers=bob_h)
        client.patch(url, json={"column_id": columns[0].id, "order": 2500.0}, headers=alice_h)
        bob = client.get(f"/api/boards/{board.id}", headers=bob_h).get_json()["data"]
        alice = client.get(f"/api/boards/{board.id}", headers=alice_h).get_json()["data"]
        assert [c["name"] for c in bob["columns"]] == ["To Do", "Done", "Doing"]
        assert [c["name"] for c in alice["columns"]] == ["Doing", "To Do", "Done"]

    def test_reorder_leaves_board_default_order_alone(self, client, db, board, columns, bob_h):
        from app.models import Column

        client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": 1500.0},
            headers=bob_h,
        )
        assert db.session.get(Column, columns[2].id).order == 3000.0

    def test_repeated_reorder_updates_one_row(self, client, db, board, columns, bob, bob_h):
        from app.models import UserColumnOrder

        url = f"/api/boards/{board.id}/columns/reorder"
        for order in (1500.0, 2500.0):
            client.patch(url, json={"column_id": columns[2].id, "order": order}, headers=bob_h)
        rows = UserColumnOrder.query.filter_by(user_id=bob.id, column_id=columns[2].id).all()
        assert len(rows) == 1 and rows[0].order == 2500.0

    def test_new_column_falls_back_to_default_order(self, client, board, columns, alice_h, bob_h):
        client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": 1500.0},
            headers=bob_h,
        )
        client.post(f"/api/boards/{board.id}/columns", json={"name": "Extra"}, headers=alice_h)
        bob = client.get(f"/api/boards/{board.id}", headers=bob_h).get_json()["data"]
        assert [c["name"] for c in bob["columns"]] == ["To Do", "Done", "Doing", "Extra"]

    def test_member_rebalance_is_per_user(self, client, board, columns, alice_h, bob_h):
        res = client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": columns[0].order + 1e-9},
            headers=bob_h,
        )
        assert res.status_code == 200
        assert [r["order"] for r in res.get_json()["data"]["rebalanced"]] == [1000.0, 2000.0, 3000.0]
        alice = client.get(f"/api/boards/{board.id}", headers=alice_h).get_json()["data"]
        assert [c["name"] for c in alice["columns"]] == ["To Do", "Doing", "Done"]

    def test_non_member_cannot_reorder(self, client, board, columns, carol_h):
        res = client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": 1500.0},
            headers=carol_h,
        )
        assert res.status_code == 403

    def test_member_attempts_change_nothing(self, client, board, columns, alice_h, bob_h):
        client.patch(f"/api/columns/{columns[0].id}", json={"name": "X"}, headers=bob_h)
        client.delete(f"/api/columns/{columns[1].id}", headers=bob_h)
        detail = client.get(f"/api/boards/{board.id}", headers=alice_h).get_json()["data"]
        assert [c["name"] for c in detail["columns"]] == ["To Do", "Doing", "Done"]

    def test_admin_can_create_rename_reorder_delete(self, client, board, columns, alice_h):
        created = client.post(f"/api/boards/{board.id}/columns", json={"name": "New"}, headers=alice_h)
        assert created.status_code == 201
        assert client.patch(f"/api/columns/{columns[0].id}", json={"name": "X"}, headers=alice_h).status_code == 200
        res = client.patch(
            f"/api/boards/{board.id}/columns/reorder",
            json={"column_id": columns[2].id, "order": 1500.0},
            headers=alice_h,
        )
        assert res.status_code == 200
        assert client.delete(f"/api/columns/{columns[1].id}", headers=alice_h).status_code == 200

    def test_non_member_still_forbidden(self, client, board, columns, carol_h):
        res = client.post(f"/api/boards/{board.id}/columns", json={"name": "x"}, headers=carol_h)
        assert res.status_code == 403
        assert client.delete(f"/api/columns/{columns[0].id}", headers=carol_h).status_code == 403

    def test_role_is_per_board(self, client, db, board, bob, bob_h):
        """Bob is a member on Alice's board but admin on the board he creates."""
        own = client.post("/api/boards", json={"name": "Bob's"}, headers=bob_h).get_json()["data"]
        res = client.post(f"/api/boards/{own['id']}/columns", json={"name": "Todo"}, headers=bob_h)
        assert res.status_code == 201
        res = client.post(f"/api/boards/{board.id}/columns", json={"name": "Nope"}, headers=bob_h)
        assert res.status_code == 403

    def test_member_promoted_to_admin_gains_access(self, client, board, bob, alice_h, bob_h):
        client.patch(f"/api/boards/{board.id}/members/{bob.id}", json={"role": "admin"}, headers=alice_h)
        res = client.post(f"/api/boards/{board.id}/columns", json={"name": "Ok"}, headers=bob_h)
        assert res.status_code == 201
