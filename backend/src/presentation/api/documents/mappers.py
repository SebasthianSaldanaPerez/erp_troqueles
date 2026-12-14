from src.documents.domain.document import Document
from src.presentation.api.documents.schemas import DocumentResponse


def document_to_response(
    document: Document,
) -> DocumentResponse:
    return DocumentResponse(
        id=str(document.id),
        order_id=(
            str(document.order_id)
            if document.order_id is not None
            else None
        ),
        filename=document.filename,
        mime_type=document.mime_type,
        size=document.size,
        document_type=document.document_type.value,
        uploaded_by=str(document.uploaded_by),
        status=document.status.value,
        expense_id=(
            str(document.expense_id)
            if document.expense_id is not None
            else None
        ),
        invoice_id=(
            str(document.invoice_id)
            if document.invoice_id is not None
            else None
        ),
        uploaded_at=document.uploaded_at,
    )
