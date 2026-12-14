from dataclasses import dataclass
from datetime import date

from src.documents.domain.document import DocumentStatus, DocumentType


@dataclass(frozen=True)
class ListCompanyDocumentsQuery:
    page: int = 1
    page_size: int = 25
    scope: str = "ALL"
    search: str | None = None
    reference: str | None = None
    uploaded_by: str | None = None
    document_type: DocumentType | None = None
    status: DocumentStatus | None = None
    date_from: date | None = None
    date_to: date | None = None
