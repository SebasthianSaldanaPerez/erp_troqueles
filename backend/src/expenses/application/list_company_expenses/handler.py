from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

from src.expenses.domain.expense import Expense

from .query import ListCompanyExpensesQuery


@dataclass(frozen=True)
class ExpenseAmountSummary:
    scope: str
    currency: str
    amount: Decimal


@dataclass(frozen=True)
class CompanyExpensesPage:
    items: list[Expense]
    total: int
    page: int
    page_size: int
    totals: list[ExpenseAmountSummary]


class CompanyExpensesReader(Protocol):
    def list_page(
        self,
        query: ListCompanyExpensesQuery,
    ) -> CompanyExpensesPage:
        ...


class ListCompanyExpensesHandler:
    def __init__(self, repository: CompanyExpensesReader):
        self._repository = repository

    def execute(
        self,
        query: ListCompanyExpensesQuery,
    ) -> CompanyExpensesPage:
        if query.page < 1 or not 1 <= query.page_size <= 100:
            raise ValueError("Invalid pagination")

        if query.scope not in {"ALL", "ORDER", "GENERAL"}:
            raise ValueError("Invalid expense scope")

        if (
            query.date_from is not None
            and query.date_to is not None
            and query.date_from > query.date_to
        ):
            raise ValueError("Invalid date range")

        return self._repository.list_page(query)
