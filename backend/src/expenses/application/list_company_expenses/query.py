from dataclasses import dataclass
from datetime import date
from uuid import UUID

from src.expenses.domain.expense import ExpenseCategory, ExpenseStatus


@dataclass(frozen=True)
class ListCompanyExpensesQuery:
    page: int = 1
    page_size: int = 25
    scope: str = "ALL"
    search: str | None = None
    date_from: date | None = None
    date_to: date | None = None
    status: ExpenseStatus | None = None
    category: ExpenseCategory | None = None
    currency: str | None = None
    supplier_id: UUID | None = None
