from abc import ABC, abstractmethod
from uuid import UUID

from .quotation_cancellation import QuotationCancellation


class QuotationCancellationRepository(ABC):

    @abstractmethod
    def save(
        self,
        cancellation: QuotationCancellation,
    ) -> None:
        pass

    @abstractmethod
    def get_by_quotation_id(
        self,
        quotation_id: UUID,
    ) -> QuotationCancellation | None:
        pass