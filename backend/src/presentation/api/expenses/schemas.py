from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field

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

class CorrectExpenseRequest(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    category: ExpenseCategory
    expense_date: date
    supplier_id: UUID | None = None
    notes: str | None = None
    reason: str = Field(min_length=1, max_length=1000)


class ExpenseCorrectionResponse(BaseModel):
    id: str
    expense_id: str
    old_description: str
    new_description: str
    old_amount: Decimal
    new_amount: Decimal
    currency: str
    old_category: str
    new_category: str
    old_expense_date: date
    new_expense_date: date
    old_supplier_id: str | None
    new_supplier_id: str | None
    old_notes: str | None
    new_notes: str | None
    reason: str
    corrected_by: str
    corrected_at: datetime | None
