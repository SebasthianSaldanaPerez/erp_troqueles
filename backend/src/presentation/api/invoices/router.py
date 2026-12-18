from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from src.documents.application.linked_document_archiver import LinkedDocumentArchiver
from src.invoices.application.correct_invoice.command import CorrectInvoiceCommand
from src.invoices.application.correct_invoice.handler import CorrectInvoiceHandler
from src.invoices.infrastructure.sqlalchemy_invoice_correction_repository import SQLAlchemyInvoiceCorrectionRepository
from src.invoices.application.register_invoice.command import (
    RegisterInvoiceCommand,
)
from src.invoices.application.register_invoice.handler import (
    RegisterInvoiceHandler,
)
from src.invoices.infrastructure.sqlalchemy_invoice_repository import (
    SQLAlchemyInvoiceRepository,
)
from src.invoices.application.list_invoices.handler import ListInvoicesHandler
from src.invoices.application.list_invoices.query import ListInvoicesQuery
from src.orders.application.errors import OrderNotFoundError
from src.orders.infrastructure.sqlalchemy_order_repository import (
    SQLAlchemyOrderRepository,
)
from src.presentation.api.dependencies import (
    get_db,
    get_invoice_correction_repository,
    get_invoice_repository,
    get_linked_document_archiver,
    get_order_repository,
)
from src.presentation.api.security import require_roles
from src.users.domain.user import User, UserRole
from src.presentation.api.invoices.schemas import (
    CorrectInvoiceRequest,
    InvoiceCorrectionResponse,
    RegisterInvoiceRequest,
    RegisterInvoiceResponse,
)
from src.invoices.application.list_invoices_by_order.handler import (
    ListInvoicesByOrderHandler,
)
from src.invoices.application.list_invoices_by_order.query import (
    ListInvoicesByOrderQuery,
)
from src.infrastructure.database.unit_of_work import (
    SQLAlchemyUnitOfWork,
)
from src.invoices.application.cancel_invoice.command import (
    CancelInvoiceCommand,
)
from src.invoices.application.cancel_invoice.handler import (
    CancelInvoiceHandler,
)
from src.invoices.application.errors import InvoiceNotFoundError
from src.presentation.api.invoices.mappers import invoice_to_response
from src.presentation.api.invoices.schemas import InvoiceResponse


router = APIRouter(
    tags=["Invoices"],
)


@router.post(
    "/orders/{order_id}/invoices",
    response_model=RegisterInvoiceResponse,
    status_code=201,
)
def register_invoice(
    order_id: UUID,
    request: RegisterInvoiceRequest,
    db: Session = Depends(get_db),
    invoice_repository: SQLAlchemyInvoiceRepository = Depends(
        get_invoice_repository
    ),
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )
),
) -> RegisterInvoiceResponse:
    handler = RegisterInvoiceHandler(
        invoice_repository=invoice_repository,
        order_repository=order_repository,
    )

    try:
        invoice_id = handler.execute(
            RegisterInvoiceCommand(
                order_id=order_id,
                folio=request.folio,
                invoice_date=request.invoice_date,
                total=request.total,
                currency=request.currency,
            )
        )

        db.commit()

    except OrderNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Order not found",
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

    return RegisterInvoiceResponse(
        id=str(invoice_id),
    )
@router.get(
    "/invoices",
    response_model=list[InvoiceResponse],
)
def list_invoices(
    repository: SQLAlchemyInvoiceRepository = Depends(get_invoice_repository),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> list[InvoiceResponse]:
    handler = ListInvoicesHandler(repository)
    invoices = handler.execute(ListInvoicesQuery())
    return [invoice_to_response(invoice) for invoice in invoices]

@router.get(
    "/orders/{order_id}/invoices",
    response_model=list[InvoiceResponse],
)
def list_invoices_by_order(
    order_id: UUID,
    repository: SQLAlchemyInvoiceRepository = Depends(
        get_invoice_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> list[InvoiceResponse]:
    handler = ListInvoicesByOrderHandler(repository)

    invoices = handler.execute(
        ListInvoicesByOrderQuery(
            order_id=order_id,
        )
    )

    return [
        invoice_to_response(invoice)
        for invoice in invoices
    ]

@router.patch(
    "/invoices/{invoice_id}/cancel",
    status_code=204,
)
def cancel_invoice(
    invoice_id: UUID,
    db: Session = Depends(get_db),
    invoice_repository: SQLAlchemyInvoiceRepository = Depends(
        get_invoice_repository
    ),
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    document_archiver: LinkedDocumentArchiver = Depends(
    get_linked_document_archiver
),
        current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )
),
) -> None:
    unit_of_work = SQLAlchemyUnitOfWork(db)

    handler = CancelInvoiceHandler(
        invoice_repository=invoice_repository,
        order_repository=order_repository,
        unit_of_work=unit_of_work,
        document_archiver=document_archiver,
    )

    try:
        handler.execute(
            CancelInvoiceCommand(
                invoice_id=invoice_id,
            )
        )

    except InvoiceNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found",
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

@router.patch(
    "/invoices/{invoice_id}/correct",
    status_code=204,
)
def correct_invoice(
    invoice_id: UUID,
    request: CorrectInvoiceRequest,
    db: Session = Depends(get_db),
    invoice_repository: SQLAlchemyInvoiceRepository = Depends(
        get_invoice_repository
    ),
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    correction_repository: SQLAlchemyInvoiceCorrectionRepository = Depends(
        get_invoice_correction_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN, UserRole.OPERATOR)
    ),
) -> None:
    handler = CorrectInvoiceHandler(
        invoice_repository=invoice_repository,
        order_repository=order_repository,
        correction_repository=correction_repository,
        unit_of_work=SQLAlchemyUnitOfWork(db),
    )

    try:
        handler.execute(
            CorrectInvoiceCommand(
                invoice_id=invoice_id,
                folio=request.folio,
                invoice_date=request.invoice_date,
                total=request.total,
                reason=request.reason,
                corrected_by=current_user.id,
            )
        )
    except InvoiceNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        db.rollback()
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get(
    "/invoices/{invoice_id}/corrections",
    response_model=list[InvoiceCorrectionResponse],
)
def list_invoice_corrections(
    invoice_id: UUID,
    invoice_repository: SQLAlchemyInvoiceRepository = Depends(
        get_invoice_repository
    ),
    correction_repository: SQLAlchemyInvoiceCorrectionRepository = Depends(
        get_invoice_correction_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
    ),
) -> list[InvoiceCorrectionResponse]:
    invoice = invoice_repository.get_by_id(invoice_id)

    if invoice is None:
        raise HTTPException(status_code=404, detail="Invoice not found")

    corrections = correction_repository.list_by_invoice_id(invoice_id)

    return [
        InvoiceCorrectionResponse(
            id=str(correction.id),
            invoice_id=str(correction.invoice_id),
            old_folio=correction.old_folio,
            new_folio=correction.new_folio,
            old_invoice_date=correction.old_invoice_date,
            new_invoice_date=correction.new_invoice_date,
            old_total=correction.old_total,
            new_total=correction.new_total,
            currency=correction.currency,
            reason=correction.reason,
            corrected_by=str(correction.corrected_by),
            corrected_at=correction.corrected_at,
        )
        for correction in corrections
    ]
