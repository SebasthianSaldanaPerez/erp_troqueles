from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from uuid import UUID, uuid4

from src.shared.domain.value_objects.money import Money


class ExpenseStatus(Enum):
    REGISTERED = "REGISTERED"
    CANCELLED = "CANCELLED"


class ExpenseCategory(Enum):
    MATERIAL = "MATERIAL"
    OUTSOURCED_SERVICE = "OUTSOURCED_SERVICE"
    TRANSPORT = "TRANSPORT"
    CONSUMABLE = "CONSUMABLE"
    TOOLING = "TOOLING"
    OTHER = "OTHER"


class Expense:
    def __init__(
        self,
        order_id: UUID | None,
        description: str,
        amount: Money,
        category: ExpenseCategory,
        expense_date: date,
        supplier_id: UUID | None = None,
        notes: str | None = None,
        expense_id: UUID | None = None,
        status: ExpenseStatus = ExpenseStatus.REGISTERED,
        created_by: UUID | None = None,
        created_at: datetime | None = None,
    ):
        self._id = expense_id or uuid4()
        self._order_id = order_id
        self._description = self._validate_description(description)
        self._amount = amount
        self._category = category
        self._expense_date = expense_date
        self._supplier_id = supplier_id
        self._notes = notes.strip() if notes else None
        self._status = status
        self._created_by = created_by
        self._created_at = created_at

    @property
    def id(self) -> UUID:
        return self._id

    @property
    def order_id(self) -> UUID | None:
        return self._order_id

    @property
    def description(self) -> str:
        return self._description

    @property
    def amount(self) -> Money:
        return self._amount

    @property
    def category(self) -> ExpenseCategory:
        return self._category

    @property
    def expense_date(self) -> date:
        return self._expense_date

    @property
    def supplier_id(self) -> UUID | None:
        return self._supplier_id

    @property
    def notes(self) -> str | None:
        return self._notes

    @property
    def status(self) -> ExpenseStatus:
        return self._status

    @property
    def created_by(self) -> UUID | None:
        return self._created_by

    @property
    def created_at(self) -> datetime | None:
        return self._created_at

    def correct(
        self,
        description: str,
        amount: Money,
        category: ExpenseCategory,
        expense_date: date,
        supplier_id: UUID | None,
        notes: str | None,
    ) -> None:
        if self._status != ExpenseStatus.REGISTERED:
            raise ValueError("Cancelled expenses cannot be corrected")

        clean_description = self._validate_description(description)

        if len(clean_description) > 500:
            raise ValueError("Expense description cannot exceed 500 characters")

        if amount.currency != self._amount.currency:
            raise ValueError("Expense currency cannot be changed by a correction")

        if not amount.amount.is_finite() or amount.amount <= Decimal("0"):
            raise ValueError("Expense amount must be greater than zero")

        if amount.amount != amount.amount.quantize(Decimal("0.01")):
            raise ValueError("Expense amount cannot exceed two decimal places")

        clean_notes = notes.strip() if notes else None

        if (
            clean_description == self._description
            and amount.amount == self._amount.amount
            and category == self._category
            and expense_date == self._expense_date
            and supplier_id == self._supplier_id
            and clean_notes == self._notes
        ):
            raise ValueError("The correction does not change any expense field")

        self._description = clean_description
        self._amount = amount
        self._category = category
        self._expense_date = expense_date
        self._supplier_id = supplier_id
        self._notes = clean_notes

    def cancel(self) -> None:
        if self._status == ExpenseStatus.CANCELLED:
            raise ValueError("Expense is already cancelled")

        self._status = ExpenseStatus.CANCELLED

    @staticmethod
    def _validate_description(description: str) -> str:
        if not description or not description.strip():
            raise ValueError("Expense description is required")

        return description.strip()
