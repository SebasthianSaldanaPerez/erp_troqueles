from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel

from src.expenses.domain.expense import ExpenseCategory


class RegisterExpenseRequest(BaseModel):
    description: str
    amount: Decimal
    currency: str = "MXN"
    category: ExpenseCategory
    expense_date: date
    supplier_id: str | None = None
    notes: str | None = None


class RegisterExpenseResponse(BaseModel):
    id: str


class ExpenseResponse(BaseModel):
    id: str
    order_id: str | None
    description: str
    amount: Decimal
    currency: str
    category: str
    expense_date: date
    supplier_id: str | None = None
    notes: str | None = None
    status: str
    created_by: str | None = None
    created_at: datetime | None = None

class ExpenseTotalResponse(BaseModel):
    scope: str
    currency: str
    amount: Decimal


class CompanyExpensesPageResponse(BaseModel):
    items: list[ExpenseResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    totals: list[ExpenseTotalResponse]
