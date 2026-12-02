from abc import ABC, abstractmethod
from uuid import UUID

from .quotation_rejection import QuotationRejection


class QuotationRejectionRepository(ABC):

    @abstractmethod
    def save(
        self,
        rejection: QuotationRejection,
    ) -> None:
        pass

    @abstractmethod
    def list_by_quotation_id(
        self,
        quotation_id: UUID,
    ) -> list[QuotationRejection]:
        pass