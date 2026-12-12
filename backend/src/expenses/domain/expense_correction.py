from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from .expense import ExpenseCategory


@dataclass(frozen=True)
class ExpenseCorrection:
    id: UUID
    expense_id: UUID
    old_description: str
    new_description: str
    old_amount: Decimal
    new_amount: Decimal
    currency: str
    old_category: ExpenseCategory
    new_category: ExpenseCategory
    old_expense_date: date
    new_expense_date: date
    old_supplier_id: UUID | None
    new_supplier_id: UUID | None
    old_notes: str | None
    new_notes: str | None
    reason: str
    corrected_by: UUID
    corrected_at: datetime | None = None
