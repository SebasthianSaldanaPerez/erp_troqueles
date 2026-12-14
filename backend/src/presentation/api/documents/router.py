from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from src.documents.application.list_company_documents.handler import ListCompanyDocumentsHandler
from src.documents.application.list_company_documents.query import ListCompanyDocumentsQuery
from src.documents.application.archive_document.command import (
    ArchiveDocumentCommand,
)
from src.documents.application.archive_document.handler import (
    ArchiveDocumentHandler,
)
from src.documents.application.errors import (
    DocumentNotFoundError,
    DocumentTargetNotFoundError,
)
from src.documents.application.list_documents_by_order.handler import (
    ListDocumentsByOrderHandler,
)
from src.documents.application.list_documents_by_order.query import (
    ListDocumentsByOrderQuery,
)
from src.documents.application.upload_order_document.command import (
    UploadOrderDocumentCommand,
)
from src.documents.application.upload_order_document.handler import (
    UploadOrderDocumentHandler,
)
from src.documents.domain.document import DocumentStatus, DocumentType
from src.orders.application.errors import OrderNotFoundError
from src.presentation.api.dependencies import (
    get_db,
    get_document_repository,
    get_file_storage,
    get_order_repository,
    get_expense_repository,
    get_invoice_repository,
)
from src.presentation.api.documents.mappers import document_to_response
from src.presentation.api.documents.schemas import CompanyDocumentResponse, CompanyDocumentsPageResponse, DocumentResponse
from src.presentation.api.security import require_roles
from src.users.domain.user import User, UserRole


router = APIRouter(
    tags=["Documents"],
)


@router.post(
    "/orders/{order_id}/documents",
    status_code=201,
)
async def upload_order_document(
    order_id: UUID,
    document_type: DocumentType = Form(...),
    file: UploadFile = File(...),
    expense_id: UUID | None = Form(None),
    invoice_id: UUID | None = Form(None),
    db: Session = Depends(get_db),
    order_repository=Depends(get_order_repository),
    document_repository=Depends(get_document_repository),
    expense_repository=Depends(get_expense_repository),
    invoice_repository=Depends(get_invoice_repository),
    file_storage=Depends(get_file_storage),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
):
    handler = UploadOrderDocumentHandler(
        order_repository=order_repository,
        document_repository=document_repository,
        expense_repository=expense_repository,
        invoice_repository=invoice_repository,
        file_storage=file_storage,
    )

    max_file_size = 20 * 1024 * 1024
    content = await file.read(max_file_size + 1)

    if len(content) > max_file_size:
        raise HTTPException(
            status_code=413,
            detail="Document exceeds the 20 MB limit",
        )

    try:
        document_id = handler.execute(
            UploadOrderDocumentCommand(
                order_id=order_id,
                filename=file.filename or "file",
                content=content,
                mime_type=(
                    file.content_type
                    or "application/octet-stream"
                ),
                document_type=document_type,
                uploaded_by=current_user.id,
                expense_id=expense_id,
                invoice_id=invoice_id,
            )
        )

        db.commit()

    except (
        OrderNotFoundError,
        DocumentTargetNotFoundError,
    ) as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise

    return {
        "id": str(document_id),
    }

@router.get(
    "/documents/{document_id}",
    response_model=DocumentResponse,
)
def get_document(
    document_id: UUID,
    document_repository=Depends(get_document_repository),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> DocumentResponse:
    document = document_repository.get_by_id(
        document_id
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    return document_to_response(document)


@router.get(
    "/documents/{document_id}/view",
)
def view_document(
    document_id: UUID,
    document_repository=Depends(get_document_repository),
    file_storage=Depends(get_file_storage),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
):
    document = document_repository.get_by_id(
        document_id
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    path = file_storage.get_path(
        document.object_key
    )

    if not path.exists():
        raise HTTPException(
            status_code=404,
            detail="Stored file not found",
        )

    return FileResponse(
        path=path,
        media_type=document.mime_type,
        filename=document.filename,
        content_disposition_type="inline",
    )


@router.patch(
    "/documents/{document_id}/archive",
    status_code=204,
)
def archive_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    repository=Depends(get_document_repository),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = ArchiveDocumentHandler(
        repository
    )

    try:
        handler.execute(
            ArchiveDocumentCommand(
                document_id=document_id,
            )
        )

        db.commit()

    except DocumentNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Document not found",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise


@router.get(
    "/orders/{order_id}/documents",
    response_model=list[DocumentResponse],
)
def list_order_documents(
    order_id: UUID,
    repository=Depends(get_document_repository),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> list[DocumentResponse]:
    handler = ListDocumentsByOrderHandler(
        repository
    )

    documents = handler.execute(
        ListDocumentsByOrderQuery(
            order_id=order_id,
        )
    )

    return [
        document_to_response(document)
        for document in documents
    ]

@router.post("/expenses/{expense_id}/documents", status_code=201)
async def upload_expense_document(
    expense_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    order_repository=Depends(get_order_repository),
    document_repository=Depends(get_document_repository),
    expense_repository=Depends(get_expense_repository),
    invoice_repository=Depends(get_invoice_repository),
    file_storage=Depends(get_file_storage),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR)),
):
    expense = expense_repository.get_by_id(expense_id)
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")

    max_file_size = 20 * 1024 * 1024
    content = await file.read(max_file_size + 1)
    if len(content) > max_file_size:
        raise HTTPException(status_code=413, detail="Document exceeds the 20 MB limit")

    mime_type = file.content_type or "application/octet-stream"
    allowed = {
        "application/pdf": content.startswith(b"%PDF-"),
        "image/jpeg": content.startswith(b"\xff\xd8\xff"),
        "image/png": content.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": content.startswith(b"RIFF") and content[8:12] == b"WEBP",
    }
    if not allowed.get(mime_type, False):
        raise HTTPException(status_code=415, detail="Unsupported or invalid document format")

    handler = UploadOrderDocumentHandler(
        order_repository=order_repository,
        document_repository=document_repository,
        file_storage=file_storage,
        expense_repository=expense_repository,
        invoice_repository=invoice_repository,
    )
    try:
        document_id = handler.execute(
            UploadOrderDocumentCommand(
                order_id=expense.order_id,
                filename=file.filename or "file",
                content=content,
                mime_type=mime_type,
                document_type=DocumentType.EXPENSE_RECEIPT,
                uploaded_by=current_user.id,
                expense_id=expense_id,
            )
        )
        db.commit()
    except (OrderNotFoundError, DocumentTargetNotFoundError) as error:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        db.rollback()
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception:
        db.rollback()
        raise
    return {"id": str(document_id)}


@router.get("/expenses/{expense_id}/documents", response_model=list[DocumentResponse])
def list_expense_documents(
    expense_id: UUID,
    repository=Depends(get_document_repository),
    expense_repository=Depends(get_expense_repository),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)),
) -> list[DocumentResponse]:
    if expense_repository.get_by_id(expense_id) is None:
        raise HTTPException(status_code=404, detail="Expense not found")
    return [document_to_response(document) for document in repository.list_by_expense_id(expense_id)]

@router.get("/documents", response_model=CompanyDocumentsPageResponse)
def list_company_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    scope: Literal["ALL", "ORDER", "ORDER_EXPENSE", "GENERAL_EXPENSE", "INVOICE"] = "ALL",
    search: str | None = Query(None, max_length=255),
    reference: str | None = Query(None, max_length=255),
    uploaded_by: str | None = Query(None, max_length=36),
    document_type: DocumentType | None = None,
    status: DocumentStatus | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    repository=Depends(get_document_repository),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)),
) -> CompanyDocumentsPageResponse:
    handler = ListCompanyDocumentsHandler(repository)

    try:
        result = handler.execute(ListCompanyDocumentsQuery(
            page=page,
            page_size=page_size,
            scope=scope,
            search=search,
            reference=reference,
            uploaded_by=uploaded_by,
            document_type=document_type,
            status=status,
            date_from=date_from,
            date_to=date_to,
        ))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    return CompanyDocumentsPageResponse(
        items=[
            CompanyDocumentResponse(
                **document_to_response(item.document).model_dump(),
                expense_description=item.expense_description,
                invoice_folio=item.invoice_folio,
            )
            for item in result.items
        ],
        total=result.total,
        page=result.page,
        page_size=result.page_size,
        total_pages=(result.total + result.page_size - 1) // result.page_size,
    )
