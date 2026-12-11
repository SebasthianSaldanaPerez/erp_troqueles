from abc import ABC, abstractmethod
from uuid import UUID

from .invoice_correction import InvoiceCorrection


class InvoiceCorrectionRepository(ABC):
    @abstractmethod
    def save(self, correction: InvoiceCorrection) -> None:
        pass

    @abstractmethod
    def list_by_invoice_id(self, invoice_id: UUID) -> list[InvoiceCorrection]:
        pass
