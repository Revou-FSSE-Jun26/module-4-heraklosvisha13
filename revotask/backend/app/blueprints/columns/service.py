from sqlalchemy import update

from app.blueprints.boards import service as board_service
from app.extensions import db
from app.models.board import Board
from app.models.card import Card
from app.models.column import Column
from app.models.comment import Comment
from app.models.mixins import utcnow
from app.utils.errors import ApiError
from app.models.user_column_order import UserColumnOrder
from app.utils.ordering import MIN_GAP, ORDER_STEP, next_order
from app.utils.queries import get_active_or_404


COLUMN_ADMIN_ERROR = "Only board admins can manage columns"


def _require_column_admin(user_id: str, board_id: str) -> None:
    """Non-members get the generic 403; members who are not admins get the specific one."""
    membership = board_service.require_member(user_id, board_id)
    if membership.role != "admin":
        raise ApiError(COLUMN_ADMIN_ERROR, 403)


def _load_column(user_id: str, column_id: str) -> Column:
    column = get_active_or_404(Column, column_id, "Column")
    _require_column_admin(user_id, column.board_id)
    return column


def create_column(user_id: str, board_id: str, payload: dict) -> Column:
    board = get_active_or_404(Board, board_id, "Board")
    _require_column_admin(user_id, board.id)
    column = Column(
        board_id=board.id,
        name=payload["name"],
        order=next_order(Column, Column.board_id == board.id),
    )
    db.session.add(column)
    db.session.commit()
    return column


def update_column(user_id: str, column_id: str, payload: dict) -> Column:
    column = _load_column(user_id, column_id)
    if not payload:
        raise ApiError("No fields to update", 400)
    column.name = payload["name"]
    db.session.commit()
    return column


def delete_column(user_id: str, column_id: str) -> str:
    column = _load_column(user_id, column_id)
    now = utcnow()
    card_ids = db.session.query(Card.id).filter(
        Card.column_id == column.id, Card.deleted_at.is_(None)
    )
    db.session.execute(
        update(Comment)
        .where(Comment.card_id.in_(card_ids), Comment.deleted_at.is_(None))
        .values(deleted_at=now)
        .execution_options(synchronize_session=False)
    )
    db.session.execute(
        update(Card)
        .where(Card.column_id == column.id, Card.deleted_at.is_(None))
        .values(deleted_at=now)
        .execution_options(synchronize_session=False)
    )
    column.deleted_at = now
    db.session.commit()
    return column.id


def effective_orders(user_id: str, board_id: str) -> dict[str, float]:
    """Column id -> the order this user sees: their own row, else the board default."""
    mine = {
        row.column_id: row.order
        for row in UserColumnOrder.active().filter_by(user_id=user_id, board_id=board_id).all()
    }
    columns = Column.active().filter_by(board_id=board_id).all()
    return {c.id: mine.get(c.id, c.order) for c in columns}


def _upsert(user_id: str, board_id: str, column_id: str, order: float, existing: dict) -> None:
    row = existing.get(column_id)
    if row is None:
        row = UserColumnOrder(user_id=user_id, board_id=board_id, column_id=column_id, order=order)
        db.session.add(row)
        existing[column_id] = row
    else:
        row.order = order


def reorder_column(
    user_id: str, board_id: str, payload: dict
) -> tuple[Column, float, list[dict]]:
    """Reorder for the calling user only. Any board member may do this.

    Writes `UserColumnOrder` rows for `user_id`; other users' rows and `Column.order`
    are untouched. Returns (column, the user's effective order, rebalanced rows).
    """
    board = get_active_or_404(Board, board_id, "Board")
    board_service.require_member(user_id, board.id)
    column = get_active_or_404(Column, payload["column_id"], "Column")
    if column.board_id != board.id:
        raise ApiError("Column does not belong to this board", 400)
    try:
        existing = {
            row.column_id: row
            for row in UserColumnOrder.active().filter_by(user_id=user_id, board_id=board.id).all()
        }
        orders = effective_orders(user_id, board.id)
        order = payload["order"]
        orders[column.id] = order
        _upsert(user_id, board.id, column.id, order, existing)
        rebalanced: list[dict] = []
        crowded = any(
            cid != column.id and abs(o - order) < MIN_GAP for cid, o in orders.items()
        )
        if crowded:
            # exact ties: the moved column sorts after the one it collided with
            ranked = sorted(orders.items(), key=lambda kv: (kv[1], kv[0] == column.id))
            for index, (cid, _) in enumerate(ranked, start=1):
                orders[cid] = index * ORDER_STEP
                _upsert(user_id, board.id, cid, orders[cid], existing)
            rebalanced = [{"id": cid, "order": orders[cid]} for cid, _ in ranked]
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return column, orders[column.id], rebalanced
