from app.extensions import db
from app.models.mixins import AuditMixin, new_uuid


class UserColumnOrder(AuditMixin, db.Model):
    """A user's own FLOAT order for a column. `Column.order` stays the board default."""

    __tablename__ = "user_column_orders"

    id = db.Column(db.String(36), primary_key=True, default=new_uuid)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    board_id = db.Column(db.String(36), db.ForeignKey("boards.id"), nullable=False, index=True)
    column_id = db.Column(db.String(36), db.ForeignKey("columns.id"), nullable=False, index=True)
    order = db.Column(db.Float, nullable=False)

    __table_args__ = (
        db.UniqueConstraint("user_id", "column_id", name="uq_user_column_orders_user_column"),
    )
