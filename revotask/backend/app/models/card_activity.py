from app.extensions import db
from app.models.mixins import AuditMixin, new_uuid


class CardActivity(AuditMixin, db.Model):
    """Append-only audit trail for a card (created, updated, moved, reviewed)."""

    __tablename__ = "card_activities"

    id = db.Column(db.String(36), primary_key=True, default=new_uuid)
    card_id = db.Column(db.String(36), db.ForeignKey("cards.id"), nullable=False, index=True)
    actor_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    action = db.Column(db.String(50), nullable=False)
    detail = db.Column(db.Text, nullable=False)

    actor = db.relationship("User", foreign_keys=[actor_id], lazy="joined")
