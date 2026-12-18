from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Callable, Generic, TypeVar
from uuid import UUID


T = TypeVar("T")


@dataclass(frozen=True)
class PageQuery:
    page: int = 1
    page_size: int = 25
    search: str | None = None
    status: str | None = None
    customer_id: UUID | None = None
    billing_status: str | None = None
    date_from: date | None = None
    date_to: date | None = None
    min_total: Decimal | None = None
    max_total: Decimal | None = None

    def __post_init__(self) -> None:
        if self.page < 1 or self.page > 1_000_000:
            raise ValueError("Page must be between 1 and 1000000")
        if not 1 <= self.page_size <= 100:
            raise ValueError("Page size must be between 1 and 100")
        if self.search is not None and len(self.search) > 255:
            raise ValueError("Search must not exceed 255 characters")
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("Start date must not exceed end date")
        for amount in (self.min_total, self.max_total):
            if amount is not None and (not amount.is_finite() or amount < 0):
                raise ValueError("Amounts must be finite and nonnegative")
        if self.min_total is not None and self.max_total is not None and self.min_total > self.max_total:
            raise ValueError("Minimum total must not exceed maximum total")

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


@dataclass(frozen=True)
class PageResult(Generic[T]):
    items: list[T]
    page: int
    page_size: int
    total: int

    @property
    def total_pages(self) -> int:
        return (self.total + self.page_size - 1) // self.page_size


@dataclass(frozen=True)
class CustomerListItem:
    id: UUID
    business_name: str
    status: str
    rfc: str | None
    contact_name: str | None
    phone: str | None
    email: str | None


@dataclass(frozen=True)
class SupplierListItem:
    id: UUID
    name: str
    status: str
    rfc: str | None
    contact_name: str | None
    phone: str | None
    email: str | None


@dataclass(frozen=True)
class QuotationListItem:
    id: UUID
    customer_id: UUID
    customer_name: str | None
    status: str
    currency: str
    created_at: datetime | None
    subtotal: Decimal
    tax: Decimal
    total: Decimal


@dataclass(frozen=True)
class OrderListItem(QuotationListItem):
    billing_status: str


class ListPageHandler(Generic[T]):

    def __init__(self, reader: Callable[[PageQuery], PageResult[T]]):
        self._reader = reader

    def execute(self, query: PageQuery) -> PageResult[T]:
        return self._reader(query)
