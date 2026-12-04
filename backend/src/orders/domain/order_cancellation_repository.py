from abc import ABC, abstractmethod
from uuid import UUID

from .order_cancellation import OrderCancellation


class OrderCancellationRepository(ABC):

    @abstractmethod
    def save(
        self,
        cancellation: OrderCancellation,
    ) -> None:
        pass

    @abstractmethod
    def get_by_order_id(
        self,
        order_id: UUID,
    ) -> OrderCancellation | None:
        pass