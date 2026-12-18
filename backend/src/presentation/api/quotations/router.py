from datetime import date
from decimal import Decimal
from io import BytesIO
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel

from src.infrastructure.database.sqlalchemy_list_reader import SQLAlchemyListReader
from src.presentation.api.page_responses import PageResponse
from src.shared.application.list_pages import ListPageHandler, PageQuery, QuotationListItem
from src.quotations.infrastructure.pdf.quotation_pdf_generator import QuotationPdfData, QuotationPdfItem, generate_quotation_pdf
from src.customers.infrastructure.sqlalchemy_customer_repository import SQLAlchemyCustomerRepository
from src.orders.infrastructure.sqlalchemy_order_revision_repository import SQLAlchemyOrderRevisionRepository
from src.quotations.application.create_quotation.command import (
    CreateQuotationCommand,
)
from src.presentation.api.security import require_roles
from src.users.domain.user import User, UserRole
from src.orders.infrastructure.sqlalchemy_order_repository import (
    SQLAlchemyOrderRepository,
)
from src.quotations.application.convert_quotation_to_order.command import (
    ConvertQuotationToOrderCommand,
)
from src.quotations.application.convert_quotation_to_order.handler import (
    ConvertQuotationToOrderHandler,
)
from src.quotations.application.reopen_quotation.command import (
    ReopenQuotationCommand,
)
from src.quotations.application.reopen_quotation.handler import (
    ReopenQuotationHandler,
)
from src.quotations.application.accept_quotation.command import (
    AcceptQuotationCommand,
)
from src.quotations.application.accept_quotation.handler import (
    AcceptQuotationHandler,
)
from src.quotations.application.cancel_quotation.command import (
    CancelQuotationCommand,
)
from src.quotations.application.cancel_quotation.handler import (
    CancelQuotationHandler,
)
from src.quotations.application.reject_quotation.command import (
    RejectQuotationCommand,
)
from src.quotations.application.reject_quotation.handler import (
    RejectQuotationHandler,
)
from src.quotations.application.send_quotation.command import (
    SendQuotationCommand,
)
from src.quotations.application.send_quotation.handler import (
    SendQuotationHandler,
)
from src.quotations.application.create_quotation.handler import (
    CreateQuotationHandler,
)
from src.quotations.application.errors import (QuotationNotFoundError, QuotationAlreadyConvertedError,)
from src.quotations.application.get_quotation.handler import (
    GetQuotationHandler,
)
from src.quotations.application.get_quotation.query import (
    GetQuotationQuery,
)
from src.quotations.application.list_quotations.handler import (
    ListQuotationsHandler,
)
from src.quotations.application.list_quotations.query import (
    ListQuotationsQuery,
)
from src.quotations.infrastructure.sqlalchemy_quotation_repository import (
    SQLAlchemyQuotationRepository,
)
from src.presentation.api.dependencies import (
    get_customer_repository,
    get_db,
    get_order_revision_repository,
    get_quotation_repository,
    get_order_repository,
)
from src.presentation.api.quotations.mappers import (
    quotation_to_response,
)
from src.presentation.api.quotations.schemas import (
    AddQuotationItemRequest,
    CreateQuotationRequest,
    CreateQuotationResponse,
    QuotationItemCreatedResponse,
    QuotationResponse,
    UpdateQuotationItemRequest,
    ConvertQuotationToOrderResponse,
)

from src.quotations.application.add_quotation_item.command import (
    AddQuotationItemCommand,
)
from src.quotations.application.add_quotation_item.handler import (
    AddQuotationItemHandler,
)
from src.quotations.application.remove_quotation_item.command import (
    RemoveQuotationItemCommand,
)
from src.quotations.application.remove_quotation_item.handler import (
    RemoveQuotationItemHandler,
)
from src.quotations.application.update_quotation_item.command import (
    UpdateQuotationItemCommand,
)
from src.quotations.application.update_quotation_item.handler import (
    UpdateQuotationItemHandler,
)
from src.presentation.api.dependencies import (
    get_quotation_rejection_repository,
)

from src.presentation.api.quotations.schemas import (
    RejectQuotationRequest,
    QuotationRejectionResponse,
)

from src.quotations.infrastructure.sqlalchemy_quotation_rejection_repository import (
    SQLAlchemyQuotationRejectionRepository,
)

from src.presentation.api.dependencies import (
    get_quotation_cancellation_repository,
)
from src.presentation.api.quotations.schemas import (
    CancelQuotationRequest,
    QuotationCancellationResponse,
)
from src.quotations.infrastructure.sqlalchemy_quotation_cancellation_repository import (
    SQLAlchemyQuotationCancellationRepository,
)

class QuotationOrderResponse(BaseModel):
    order_id: str | None

router = APIRouter(
    prefix="/quotations",
    tags=["Quotations"],
)

@router.post(
    "",
    response_model=CreateQuotationResponse,
    status_code=201,
)
def create_quotation(
    request: CreateQuotationRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )
),
) -> CreateQuotationResponse:
    handler = CreateQuotationHandler(repository)

    command = CreateQuotationCommand(
        customer_id=request.customer_id,
        tax_rate=request.tax_rate,
        currency=request.currency,
        user_id=current_user.id,
    )

    try:
        quotation_id = handler.execute(command)
        db.commit()

    except Exception:
        db.rollback()
        raise

    return CreateQuotationResponse(
        id=str(quotation_id),
    )

@router.get(
    "",
    response_model=list[QuotationResponse],
)
def list_quotations(
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> list[QuotationResponse]:
    handler = ListQuotationsHandler(repository)

    quotations = handler.execute(
        ListQuotationsQuery()
    )

    return [
        quotation_to_response(quotation)
        for quotation in quotations
    ]

@router.get("/page", response_model=PageResponse[QuotationListItem])
def list_quotations_page(
    page: int = Query(1, ge=1, le=1_000_000),
    page_size: int = Query(25, ge=1, le=100),
    search: str | None = Query(None, max_length=255),
    status: Literal["DRAFT", "SENT", "ACCEPTED", "REJECTED", "CANCELLED"] | None = Query(None),
    customer_id: UUID | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    min_total: Decimal | None = Query(None, ge=0),
    max_total: Decimal | None = Query(None, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)),
) -> PageResponse[QuotationListItem]:
    try:
        query = PageQuery(
            page=page, page_size=page_size, search=search, status=status,
            customer_id=customer_id, date_from=date_from, date_to=date_to,
            min_total=min_total, max_total=max_total,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    handler = ListPageHandler(SQLAlchemyListReader(db).list_quotations)
    result = handler.execute(query)
    return PageResponse[QuotationListItem].from_page(result)

@router.get(
    "/{quotation_id}",
    response_model=QuotationResponse,
)
def get_quotation(
    quotation_id: UUID,
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> QuotationResponse:
    handler = GetQuotationHandler(repository)

    try:
        quotation = handler.execute(
            GetQuotationQuery(
                quotation_id=quotation_id,
            )
        )

    except QuotationNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        ) from error

    return quotation_to_response(quotation)

@router.post(
    "/{quotation_id}/items",
    response_model=QuotationItemCreatedResponse,
    status_code=201,
)
def add_quotation_item(
    quotation_id: UUID,
    request: AddQuotationItemRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> QuotationItemCreatedResponse:
    handler = AddQuotationItemHandler(repository)

    command = AddQuotationItemCommand(
        quotation_id=quotation_id,
        description=request.description,
        quantity=request.quantity,
        unit_price=request.unit_price,
        currency=request.currency,
    )

    try:
        item_id = handler.execute(command)
        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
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

    return QuotationItemCreatedResponse(
        id=str(item_id),
    )

@router.patch(
    "/{quotation_id}/items/{item_id}",
    status_code=204,
)
def update_quotation_item(
    quotation_id: UUID,
    item_id: UUID,
    request: UpdateQuotationItemRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )
),
) -> None:
    handler = UpdateQuotationItemHandler(repository)

    command = UpdateQuotationItemCommand(
        quotation_id=quotation_id,
        item_id=item_id,
        description=request.description,
        quantity=request.quantity,
        unit_price=request.unit_price,
        currency=request.currency,
    )

    try:
        handler.execute(command)
        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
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

@router.delete(
    "/{quotation_id}/items/{item_id}",
    status_code=204,
)
def remove_quotation_item(
    quotation_id: UUID,
    item_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = RemoveQuotationItemHandler(repository)

    command = RemoveQuotationItemCommand(
        quotation_id=quotation_id,
        item_id=item_id,
    )

    try:
        handler.execute(command)
        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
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

@router.patch(
    "/{quotation_id}/send",
    status_code=204,
)
def send_quotation(
    quotation_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = SendQuotationHandler(repository)

    try:
        handler.execute(
            SendQuotationCommand(
                quotation_id=quotation_id,
            )
        )

        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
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

@router.patch(
    "/{quotation_id}/accept",
    status_code=204,
)
def accept_quotation(
    quotation_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = AcceptQuotationHandler(repository)

    try:
        handler.execute(
            AcceptQuotationCommand(
                quotation_id=quotation_id,
            )
        )

        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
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

@router.patch(
    "/{quotation_id}/reject",
    status_code=204,
)
def reject_quotation(
    quotation_id: UUID,
    request: RejectQuotationRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    rejection_repository: SQLAlchemyQuotationRejectionRepository = Depends(
        get_quotation_rejection_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = RejectQuotationHandler(
        repository=repository,
        rejection_repository=rejection_repository,
    )

    try:
        handler.execute(
            RejectQuotationCommand(
                quotation_id=quotation_id,
                reason=request.reason,
                user_id=current_user.id,
            )
        )

        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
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


@router.patch(
    "/{quotation_id}/cancel",
    status_code=204,
)
def cancel_quotation(
    quotation_id: UUID,
    request: CancelQuotationRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    cancellation_repository: SQLAlchemyQuotationCancellationRepository = Depends(
        get_quotation_cancellation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = CancelQuotationHandler(
        repository=repository,
        cancellation_repository=cancellation_repository,
    )

    try:
        handler.execute(
            CancelQuotationCommand(
                quotation_id=quotation_id,
                reason=request.reason,
                user_id=current_user.id,
            )
        )

        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except IntegrityError as error:
        db.rollback()

        if (
            "uq_quotation_cancellations_quotation_id"
            in str(error.orig)
        ):
            raise HTTPException(
                status_code=409,
                detail="Quotation already cancelled",
            ) from error

        raise

    except Exception:
        db.rollback()
        raise

@router.post(
    "/{quotation_id}/convert-to-order",
    response_model=ConvertQuotationToOrderResponse,
    status_code=201,
)
def convert_quotation_to_order(
    quotation_id: UUID,
    db: Session = Depends(get_db),
    quotation_repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    revision_repository: SQLAlchemyOrderRevisionRepository = Depends(
    get_order_revision_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> ConvertQuotationToOrderResponse:

    handler = ConvertQuotationToOrderHandler(
        quotation_repository=quotation_repository,
        order_repository=order_repository,
        revision_repository=revision_repository,
    )

    command = ConvertQuotationToOrderCommand(
        quotation_id=quotation_id,
        user_id=current_user.id,
    )

    try:
        order_id = handler.execute(command)

        db.commit()

    except QuotationNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        ) from error

    except QuotationAlreadyConvertedError as error:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Esta cotización ya tiene una orden generada.",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except IntegrityError as error:
        db.rollback()

        sqlstate = (
            getattr(error.orig, "sqlstate", None)
            or getattr(error.orig, "pgcode", None)
        )

        constraint_name = getattr(
            getattr(error.orig, "diag", None),
            "constraint_name",
            None,
        )

        if (
            sqlstate == "23505"
            and constraint_name == "orders_origin_quotation_id_key"
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Esta cotización ya tiene una orden generada."
                ),
            ) from error

        raise

    except Exception:
        db.rollback()
        raise

    return ConvertQuotationToOrderResponse(
        order_id=str(order_id),
    )

@router.patch(
    "/{quotation_id}/reopen",
    status_code=204,
)
def reopen_quotation(
    quotation_id: UUID,
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
    db: Session = Depends(get_db),
    repository=Depends(
        get_quotation_repository
    ),
) -> None:
    handler = ReopenQuotationHandler(
        repository
    )

    try:
        handler.execute(
            ReopenQuotationCommand(
                quotation_id=quotation_id,
            )
        )

        db.commit()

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
    "/{quotation_id}/order",
    response_model=QuotationOrderResponse,
)
def get_quotation_order(
    quotation_id: UUID,
    quotation_repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> QuotationOrderResponse:

    quotation = quotation_repository.get_by_id(
        quotation_id
    )

    if quotation is None:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        )

    order = order_repository.get_by_origin_quotation_id(
        quotation_id
    )

    return QuotationOrderResponse(
        order_id=str(order.id) if order else None
    )

@router.get(
    "/{quotation_id}/rejections",
    response_model=list[QuotationRejectionResponse],
)
def list_quotation_rejections(
    quotation_id: UUID,
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    rejection_repository: SQLAlchemyQuotationRejectionRepository = Depends(
        get_quotation_rejection_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> list[QuotationRejectionResponse]:
    quotation = repository.get_by_id(quotation_id)

    if quotation is None:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        )

    rejections = rejection_repository.list_by_quotation_id(
        quotation_id
    )

    return [
        QuotationRejectionResponse(
            id=str(rejection.id),
            quotation_id=str(rejection.quotation_id),
            reason=rejection.reason,
            rejected_by=str(rejection.rejected_by),
            rejected_at=rejection.rejected_at,
        )
        for rejection in rejections
    ]

@router.get(
    "/{quotation_id}/cancellation",
    response_model=QuotationCancellationResponse | None,
)
def get_quotation_cancellation(
    quotation_id: UUID,
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    cancellation_repository: SQLAlchemyQuotationCancellationRepository = Depends(
        get_quotation_cancellation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> QuotationCancellationResponse | None:
    quotation = repository.get_by_id(quotation_id)

    if quotation is None:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        )

    cancellation = cancellation_repository.get_by_quotation_id(
        quotation_id
    )

    if cancellation is None:
        return None

    return QuotationCancellationResponse(
        id=str(cancellation.id),
        quotation_id=str(cancellation.quotation_id),
        reason=cancellation.reason,
        cancelled_by=str(cancellation.cancelled_by),
        cancelled_at=cancellation.cancelled_at,
    )

@router.get(
    "/{quotation_id}/pdf",
    responses={200: {"content": {"application/pdf": {}}}},
)
def download_quotation_pdf(
    quotation_id: UUID,
    repository: SQLAlchemyQuotationRepository = Depends(
        get_quotation_repository
    ),
    customer_repository: SQLAlchemyCustomerRepository = Depends(
        get_customer_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> StreamingResponse:
    handler = GetQuotationHandler(repository)

    try:
        quotation = handler.execute(
            GetQuotationQuery(quotation_id=quotation_id)
        )
    except QuotationNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Quotation not found",
        ) from error

    customer = customer_repository.get_by_id(quotation.customer_id)

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Quotation customer not found",
        )

    response = quotation_to_response(quotation)

    document = QuotationPdfData(
        id=str(response.id),
        customer_name=customer.business_name,
        status=quotation.status.value,
        currency=response.currency,
        tax_rate=response.tax_rate,
        created_at=quotation.created_at,
        items=[
            QuotationPdfItem(
                description=item.description,
                quantity=item.quantity,
                unit_price=item.unit_price,
                total=item.total,
            )
            for item in response.items
        ],
        subtotal=response.subtotal,
        tax=response.tax,
        total=response.total,
    )

    pdf_bytes = generate_quotation_pdf(document)

    return StreamingResponse(
        BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="cotizacion-{quotation.id}.pdf"'
            ),
            "Cache-Control": "private, no-store",
        },
    )

