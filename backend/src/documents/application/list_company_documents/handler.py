from dataclasses import dataclass
from datetime import date
from typing import Protocol

from src.documents.domain.document import Document

from .query import ListCompanyDocumentsQuery


@dataclass(frozen=True)
class CompanyDocumentItem:
    document: Document
    expense_description: str | None
    invoice_folio: str | None


@dataclass(frozen=True)
class CompanyDocumentsPage:
    items: list[CompanyDocumentItem]
    total: int
    page: int
    page_size: int


class CompanyDocumentsReader(Protocol):
    def list_page(self, query: ListCompanyDocumentsQuery) -> CompanyDocumentsPage:
        ...


class ListCompanyDocumentsHandler:
    def __init__(self, repository: CompanyDocumentsReader):
        self._repository = repository

    def execute(self, query: ListCompanyDocumentsQuery) -> CompanyDocumentsPage:
        if query.page < 1 or not 1 <= query.page_size <= 100:
            raise ValueError("Invalid pagination")

        if query.scope not in {"ALL", "ORDER", "ORDER_EXPENSE", "GENERAL_EXPENSE", "INVOICE"}:
            raise ValueError("Invalid document scope")

        if query.date_from and query.date_to and query.date_from > query.date_to:
            raise ValueError("Invalid date range")

        if query.date_to == date.max:
            raise ValueError("Invalid end date")

        return self._repository.list_page(query)
