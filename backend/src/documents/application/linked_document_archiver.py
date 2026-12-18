from abc import ABC, abstractmethod
from uuid import UUID


class LinkedDocumentArchiver(ABC):

    @abstractmethod
    def archive_by_expense_id(self, expense_id: UUID) -> None:
        pass

    @abstractmethod
    def archive_by_invoice_id(self, invoice_id: UUID) -> None:
        pass
