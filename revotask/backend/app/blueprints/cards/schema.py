import re
from datetime import timezone

from marshmallow import Schema, fields, pre_load, validate

from app.models.card import PRIORITIES
from app.models.mixins import utcnow
from app.utils.schema import StrictSchema, order_field, uuid_str


def is_overdue(card) -> bool:
    """Past due, not approved, and not sitting in a "Done" column."""
    due = card.due_date
    if due is None or card.review_status == "approved":
        return False
    if card.column is not None and card.column.name.strip().lower() == "done":
        return False
    if due.tzinfo is None:
        due = due.replace(tzinfo=timezone.utc)
    return due < utcnow()


class _CardFieldsMixin:
    @pre_load
    def normalise(self, data, **kwargs):
        if not isinstance(data, dict):
            return data
        data = dict(data)
        if isinstance(data.get("title"), str):
            data["title"] = data["title"].strip()
        due = data.get("due_date")
        if isinstance(due, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", due.strip()):
            data["due_date"] = f"{due.strip()}T00:00:00+00:00"  # plain date means midnight UTC
        return data


class CardCreateSchema(_CardFieldsMixin, StrictSchema):
    title = fields.String(required=True, validate=validate.Length(min=1, max=200))
    description = fields.String(allow_none=True)
    assignee_id = uuid_str(allow_none=True)
    due_date = fields.DateTime(allow_none=True)
    priority = fields.String(validate=validate.OneOf(PRIORITIES))


class CardUpdateSchema(CardCreateSchema):
    """Loaded with partial=True; the service rejects an empty body."""


class CardPositionSchema(StrictSchema):
    column_id = uuid_str(required=True)
    order = order_field()


class CardSchema(Schema):
    id = fields.String()
    column_id = fields.String()
    board_id = fields.Function(lambda card: card.column.board_id)
    title = fields.String()
    description = fields.String(allow_none=True)
    assignee_id = fields.String(allow_none=True)
    assignee = fields.Function(
        lambda card: (
            {"id": card.assignee.id, "name": card.assignee.name} if card.assignee else None
        )
    )
    due_date = fields.DateTime(format="iso", allow_none=True)
    priority = fields.String()
    review_status = fields.String()
    review_note = fields.String(allow_none=True)
    is_overdue = fields.Function(lambda card: is_overdue(card))
    order = fields.Float()
    completed_at = fields.DateTime(format="iso", allow_none=True)
    created_at = fields.DateTime(format="iso")
    updated_at = fields.DateTime(format="iso")


class CommentSchema(Schema):
    id = fields.String()
    card_id = fields.String()
    author_id = fields.String()
    author_name = fields.Function(lambda c: c.author.name if c.author else None)
    body = fields.String()
    created_at = fields.DateTime(format="iso")
    updated_at = fields.DateTime(format="iso")


class ActivitySchema(Schema):
    type = fields.String()
    actor_id = fields.String(allow_none=True)
    actor_name = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso")


class CardDetailSchema(CardSchema):
    comments = fields.List(fields.Nested(CommentSchema))
    activity = fields.List(fields.Nested(ActivitySchema))


class TaskItemSchema(Schema):
    id = fields.String()
    title = fields.String()
    board_id = fields.String()
    board_name = fields.String()
    column_name = fields.String()
    due_date = fields.DateTime(format="iso", allow_none=True)
    completed_at = fields.DateTime(format="iso", allow_none=True)


class TaskListSchema(Schema):
    items = fields.List(fields.Nested(TaskItemSchema))
    total = fields.Integer()
    completed = fields.Integer()
    open = fields.Integer()


class ReviewSubmitSchema(StrictSchema):
    note = fields.String(allow_none=True, validate=validate.Length(max=2000))


class ReviewDecisionSchema(StrictSchema):
    decision = fields.String(required=True, validate=validate.OneOf(("approve", "reject")))
    feedback = fields.String(allow_none=True, validate=validate.Length(max=2000))


class CardActivityLogSchema(Schema):
    id = fields.String()
    card_id = fields.String()
    actor_id = fields.String()
    actor_name = fields.Function(lambda a: a.actor.name if a.actor else None)
    action = fields.String()
    detail = fields.String()
    created_at = fields.DateTime(format="iso")
