from uuid import UUID, uuid4

from src.documents.application.errors import DocumentTargetNotFoundError
from src.documents.application.file_storage import FileStorage
from src.documents.domain.document import Document, DocumentType
from src.documents.domain.document_repository import DocumentRepository
from src.expenses.domain.expense import ExpenseStatus
from src.expenses.domain.expense_repository import ExpenseRepository
from src.invoices.domain.invoice import InvoiceStatus
from src.invoices.domain.invoice_repository import InvoiceRepository
from src.orders.application.errors import OrderNotFoundError
from src.orders.domain.order_repository import OrderRepository

from .command import UploadOrderDocumentCommand


class UploadOrderDocumentHandler:
    def __init__(
        self,
        order_repository: OrderRepository,
        document_repository: DocumentRepository,
        file_storage: FileStorage,
        expense_repository: ExpenseRepository,
        invoice_repository: InvoiceRepository,
    ):
        self._order_repository = order_repository
        self._document_repository = document_repository
        self._file_storage = file_storage
        self._expense_repository = expense_repository
        self._invoice_repository = invoice_repository

    def execute(self, command: UploadOrderDocumentCommand) -> UUID:
        if command.expense_id is not None and command.invoice_id is not None:
            raise ValueError("Document cannot belong to an expense and an invoice simultaneously")

        if command.order_id is None:
            if command.expense_id is None or command.invoice_id is not None:
                raise ValueError("A document without an order must belong to a general expense")
        else:
            order = self._order_repository.get_by_id(command.order_id)
            if order is None:
                raise OrderNotFoundError(f"Order {command.order_id} was not found")

        if command.expense_id is not None:
            expense = self._expense_repository.get_by_id_for_update(command.expense_id)
            if expense is None:
                raise DocumentTargetNotFoundError("Expense not found")
            if expense.status == ExpenseStatus.CANCELLED:
                raise ValueError("Documents cannot be attached to cancelled expenses")
            if expense.order_id != command.order_id:
                raise ValueError("Expense does not belong to the selected order")
            if command.document_type != DocumentType.EXPENSE_RECEIPT:
                raise ValueError("Expense documents must use EXPENSE_RECEIPT")

        if command.invoice_id is not None:
            invoice = self._invoice_repository.get_by_id_for_update(command.invoice_id)
            if invoice is None:
                raise DocumentTargetNotFoundError("Invoice not found")
            if invoice.status == InvoiceStatus.CANCELLED:
                raise ValueError("Documents cannot be attached to cancelled invoices")
            if invoice.order_id != command.order_id:
                raise ValueError("Invoice does not belong to the selected order")
            if command.document_type != DocumentType.INVOICE:
                raise ValueError("Invoice documents must use INVOICE")

        filename = command.filename.replace("\\", "/").split("/")[-1].strip()
        if not filename or len(filename) > 255:
            raise ValueError("Invalid document filename")
        if not command.content:
            raise ValueError("Document cannot be empty")

        document_id = uuid4()
        if command.order_id is None:
            object_key = f"expenses/{command.expense_id}/{document_id}"
        else:
            object_key = f"orders/{command.order_id}/{document_id}-{filename}"

        document = Document(
            document_id=document_id,
            order_id=command.order_id,
            filename=filename,
            object_key=object_key,
            mime_type=command.mime_type,
            size=len(command.content),
            document_type=command.document_type,
            uploaded_by=command.uploaded_by,
            expense_id=command.expense_id,
            invoice_id=command.invoice_id,
        )

        self._file_storage.upload(
            object_key=object_key,
            content=command.content,
            content_type=command.mime_type,
        )
        self._document_repository.save(document)
        return document.id
