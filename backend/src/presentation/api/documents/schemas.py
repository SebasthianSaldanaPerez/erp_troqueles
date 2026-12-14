from datetime import datetime

from pydantic import BaseModel


class UploadDocumentResponse(BaseModel):
    id: str


class DocumentResponse(BaseModel):
    id: str
    order_id: str | None = None
    filename: str
    mime_type: str
    size: int
    document_type: str
    uploaded_by: str
    status: str
    expense_id: str | None = None
    invoice_id: str | None = None
    uploaded_at: datetime | None = None

class CompanyDocumentResponse(DocumentResponse):
    expense_description: str | None = None
    invoice_folio: str | None = None


class CompanyDocumentsPageResponse(BaseModel):
    items: list[CompanyDocumentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
