from abc import ABC, abstractmethod
from uuid import UUID

from .expense_correction import ExpenseCorrection


class ExpenseCorrectionRepository(ABC):
    @abstractmethod
    def save(self, correction: ExpenseCorrection) -> None:
        pass

    @abstractmethod
    def list_by_expense_id(self, expense_id: UUID) -> list[ExpenseCorrection]:
        pass
