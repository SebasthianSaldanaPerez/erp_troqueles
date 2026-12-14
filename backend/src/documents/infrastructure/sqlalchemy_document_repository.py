from datetime import datetime, time, timedelta, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from src.documents.application.list_company_documents.handler import CompanyDocumentItem, CompanyDocumentsPage
from src.documents.application.list_company_documents.query import ListCompanyDocumentsQuery
from src.infrastructure.database.models.expense_model import ExpenseModel
from src.infrastructure.database.models.invoice_model import InvoiceModel
from src.documents.domain.document import (
    Document,
    DocumentStatus,
    DocumentType,
)
from src.documents.domain.document_repository import DocumentRepository
from src.infrastructure.database.models.document_model import DocumentModel


class SQLAlchemyDocumentRepository(DocumentRepository):

    def __init__(self, session: Session):
        self._session = session

    def save(self, document: Document) -> None:
        model = self._session.get(
            DocumentModel,
            document.id,
        )

        if model is None:
            model = DocumentModel(
                id=document.id,
                order_id=document.order_id,
                filename=document.filename,
                object_key=document.object_key,
                mime_type=document.mime_type,
                size=document.size,
                document_type=document.document_type.value,
                uploaded_by=document.uploaded_by,
                expense_id=document.expense_id,
                invoice_id=document.invoice_id,
                status=document.status.value,
            )

            self._session.add(model)
            return

        model.filename = document.filename
        model.object_key = document.object_key
        model.mime_type = document.mime_type
        model.size = document.size
        model.document_type = document.document_type.value
        model.uploaded_by = document.uploaded_by
        model.status = document.status.value

    def get_by_id(
        self,
        document_id: UUID,
    ) -> Document | None:
        model = self._session.get(
            DocumentModel,
            document_id,
        )

        if model is None:
            return None

        return self._to_domain(model)

    def list_by_order_id(
        self,
        order_id: UUID,
    ) -> list[Document]:
        statement = select(DocumentModel).where(
            DocumentModel.order_id == order_id
        )

        models = self._session.scalars(
            statement
        ).all()

        return [
            self._to_domain(model)
            for model in models
        ]

    def list_by_expense_id(self, expense_id: UUID) -> list[Document]:
        statement = (
            select(DocumentModel)
            .where(DocumentModel.expense_id == expense_id)
            .order_by(DocumentModel.uploaded_at.desc().nulls_last(), DocumentModel.id.desc())
        )
        models = self._session.scalars(statement).all()
        return [self._to_domain(model) for model in models]

    def list_page(self, query: ListCompanyDocumentsQuery) -> CompanyDocumentsPage:
        filters = []

        if query.scope == "ORDER":
            filters.extend((
                DocumentModel.order_id.is_not(None),
                DocumentModel.expense_id.is_(None),
                DocumentModel.invoice_id.is_(None),
            ))
        elif query.scope == "ORDER_EXPENSE":
            filters.extend((
                DocumentModel.order_id.is_not(None),
                DocumentModel.expense_id.is_not(None),
            ))
        elif query.scope == "GENERAL_EXPENSE":
            filters.extend((
                DocumentModel.order_id.is_(None),
                DocumentModel.expense_id.is_not(None),
            ))
        elif query.scope == "INVOICE":
            filters.append(DocumentModel.invoice_id.is_not(None))

        if query.document_type is not None:
            filters.append(DocumentModel.document_type == query.document_type.value)
        if query.status is not None:
            filters.append(DocumentModel.status == query.status.value)

        if query.search and query.search.strip():
            filters.append(DocumentModel.filename.icontains(query.search.strip(), autoescape=True))

        if query.reference and query.reference.strip():
            reference = query.reference.strip()
            filters.append(or_(
                cast(DocumentModel.id, String).icontains(reference, autoescape=True),
                cast(DocumentModel.order_id, String).icontains(reference, autoescape=True),
                cast(DocumentModel.expense_id, String).icontains(reference, autoescape=True),
                cast(DocumentModel.invoice_id, String).icontains(reference, autoescape=True),
                ExpenseModel.description.icontains(reference, autoescape=True),
                InvoiceModel.folio.icontains(reference, autoescape=True),
            ))

        if query.uploaded_by and query.uploaded_by.strip():
            filters.append(cast(DocumentModel.uploaded_by, String).icontains(
                query.uploaded_by.strip(), autoescape=True,
            ))

        if query.date_from or query.date_to:
            mexico = ZoneInfo("America/Mexico_City")
            if query.date_from:
                start = datetime.combine(query.date_from, time.min, tzinfo=mexico)
                filters.append(DocumentModel.uploaded_at >= start.astimezone(timezone.utc))
            if query.date_to:
                end = datetime.combine(query.date_to + timedelta(days=1), time.min, tzinfo=mexico)
                filters.append(DocumentModel.uploaded_at < end.astimezone(timezone.utc))

        statement = (
            select(DocumentModel, ExpenseModel.description, InvoiceModel.folio)
            .select_from(DocumentModel)
            .outerjoin(ExpenseModel, DocumentModel.expense_id == ExpenseModel.id)
            .outerjoin(InvoiceModel, DocumentModel.invoice_id == InvoiceModel.id)
            .where(*filters)
        )

        count_statement = select(func.count()).select_from(statement.subquery())
        total = self._session.scalar(count_statement) or 0

        rows = self._session.execute(
            statement.order_by(
                DocumentModel.uploaded_at.desc().nulls_last(),
                DocumentModel.id.desc(),
            )
            .offset((query.page - 1) * query.page_size)
            .limit(query.page_size)
        ).all()

        return CompanyDocumentsPage(
            items=[
                CompanyDocumentItem(
                    document=self._to_domain(model),
                    expense_description=description,
                    invoice_folio=folio,
                )
                for model, description, folio in rows
            ],
            total=total,
            page=query.page,
            page_size=query.page_size,
        )


    @staticmethod
    def _to_domain(
        model: DocumentModel,
    ) -> Document:
        return Document(
            document_id=model.id,
            order_id=model.order_id if model.order_id is not None else None,
            filename=model.filename,
            object_key=model.object_key,
            mime_type=model.mime_type,
            size=model.size,
            document_type=DocumentType(model.document_type),
            uploaded_by=model.uploaded_by,
            status=DocumentStatus(model.status),
            expense_id=model.expense_id,
            invoice_id=model.invoice_id,
            uploaded_at=model.uploaded_at,
        )