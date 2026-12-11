from src.invoices.application.list_invoices.query import ListInvoicesQuery
from src.invoices.domain.invoice import Invoice
from src.invoices.domain.invoice_repository import InvoiceRepository


class ListInvoicesHandler:
    def __init__(self, repository: InvoiceRepository):
        self._repository = repository

    def execute(self, query: ListInvoicesQuery) -> list[Invoice]:
        return self._repository.list_all()
