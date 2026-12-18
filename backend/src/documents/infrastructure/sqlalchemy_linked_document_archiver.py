from uuid import UUID

from sqlalchemy import update
from sqlalchemy.orm import Session

from src.documents.application.linked_document_archiver import LinkedDocumentArchiver
from src.documents.domain.document import DocumentStatus
from src.infrastructure.database.models.document_model import DocumentModel


class SQLAlchemyLinkedDocumentArchiver(LinkedDocumentArchiver):

    def __init__(self, session: Session):
        self._session = session

    def archive_by_expense_id(self, expense_id: UUID) -> None:
        self._session.execute(
            update(DocumentModel)
            .where(
                DocumentModel.expense_id == expense_id,
                DocumentModel.status == DocumentStatus.ACTIVE.value,
            )
            .values(status=DocumentStatus.ARCHIVED.value)
        )

    def archive_by_invoice_id(self, invoice_id: UUID) -> None:
        self._session.execute(
            update(DocumentModel)
            .where(
                DocumentModel.invoice_id == invoice_id,
                DocumentModel.status == DocumentStatus.ACTIVE.value,
            )
            .values(status=DocumentStatus.ARCHIVED.value)
        )
