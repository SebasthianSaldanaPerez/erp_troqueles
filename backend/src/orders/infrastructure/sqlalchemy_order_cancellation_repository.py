from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.infrastructure.database.models.order_cancellation_model import (
    OrderCancellationModel,
)
from src.orders.domain.order_cancellation import (
    OrderCancellation,
)
from src.orders.domain.order_cancellation_repository import (
    OrderCancellationRepository,
)


class SQLAlchemyOrderCancellationRepository(
    OrderCancellationRepository
):

    def __init__(self, session: Session):
        self._session = session

    def save(
        self,
        cancellation: OrderCancellation,
    ) -> None:
        model = OrderCancellationModel(
            id=cancellation.id,
            order_id=cancellation.order_id,
            reason=cancellation.reason,
            cancelled_by=cancellation.cancelled_by,
            cancelled_at=cancellation.cancelled_at,
        )

        self._session.add(model)

    def get_by_order_id(
        self,
        order_id: UUID,
    ) -> OrderCancellation | None:
        statement = select(
            OrderCancellationModel
        ).where(
            OrderCancellationModel.order_id
            == order_id
        )

        model = self._session.scalar(statement)

        if model is None:
            return None

        return OrderCancellation(
            id=model.id,
            order_id=model.order_id,
            reason=model.reason,
            cancelled_by=model.cancelled_by,
            cancelled_at=model.cancelled_at,
        )