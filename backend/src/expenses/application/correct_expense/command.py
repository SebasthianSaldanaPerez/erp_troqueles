from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from uuid import UUID

from src.expenses.domain.expense import ExpenseCategory


@dataclass(frozen=True)
class CorrectExpenseCommand:
    expense_id: UUID
    description: str
    amount: Decimal
    category: ExpenseCategory
    expense_date: date
    supplier_id: UUID | None
    notes: str | None
    reason: str
    corrected_by: UUID
