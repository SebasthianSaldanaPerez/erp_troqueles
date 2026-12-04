from src.orders.application.errors import OrderNotFoundError
from src.orders.domain.order_cancellation import (
    OrderCancellation,
)
from src.orders.domain.order_cancellation_repository import (
    OrderCancellationRepository,
)
from src.orders.domain.order_repository import OrderRepository

from .command import CancelOrderCommand


class CancelOrderHandler:

    def __init__(
        self,
        repository: OrderRepository,
        cancellation_repository: OrderCancellationRepository,
    ):
        self._repository = repository
        self._cancellation_repository = cancellation_repository

    def execute(
        self,
        command: CancelOrderCommand,
    ) -> None:
        order = self._repository.get_by_id(
            command.order_id
        )

        if order is None:
            raise OrderNotFoundError(
                f"Order {command.order_id} was not found"
            )

        cancellation = OrderCancellation.create(
            order_id=order.id,
            reason=command.reason,
            cancelled_by=command.user_id,
        )

        order.cancel()

        self._repository.save(order)
        self._cancellation_repository.save(cancellation)