from datetime import date
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from src.infrastructure.database.sqlalchemy_list_reader import SQLAlchemyListReader
from src.presentation.api.page_responses import PageResponse
from src.shared.application.list_pages import ListPageHandler, OrderListItem, PageQuery
from src.orders.application.cancel_order.command import (
    CancelOrderCommand,
)
from src.orders.application.cancel_order.handler import (
    CancelOrderHandler,
)
from src.orders.application.mark_order_as_paid.command import (
    MarkOrderAsPaidCommand,
)
from src.orders.application.mark_order_as_paid.handler import (
    MarkOrderAsPaidHandler,
)
from src.presentation.api.security import require_roles
from src.users.domain.user import User, UserRole

from src.expenses.infrastructure.sqlalchemy_expense_repository import (
    SQLAlchemyExpenseRepository,
)
from src.orders.application.get_order_profitability.handler import (
    GetOrderProfitabilityHandler,
)
from src.orders.application.get_order_profitability.query import (
    GetOrderProfitabilityQuery,
)
from src.presentation.api.orders.schemas import (
    CancelOrderRequest,
    OrderCancellationResponse,
    OrderProfitabilityResponse,
    OrderResponse,
)
from src.orders.application.deliver_order.command import (
    DeliverOrderCommand,
)
from src.infrastructure.database.unit_of_work import (
    SQLAlchemyUnitOfWork,
)
from src.orders.application.list_order_revisions.handler import (
    ListOrderRevisionsHandler,
)
from src.orders.application.list_order_revisions.query import (
    ListOrderRevisionsQuery,
)
from src.orders.application.revise_order.command import (
    ReviseOrderCommand,
)
from src.orders.application.revise_order.handler import (
    ReviseOrderHandler,
)
from src.orders.infrastructure.sqlalchemy_order_revision_repository import (
    SQLAlchemyOrderRevisionRepository,
)
from src.orders.application.deliver_order.handler import (
    DeliverOrderHandler,
)
from src.orders.application.errors import (
    OrderNotFoundError,
    OrderRevisionNotFoundError,
)
from src.orders.application.get_order_revision.handler import (
    GetOrderRevisionHandler,
)
from src.orders.application.get_order_revision.query import (
    GetOrderRevisionQuery,
)
from src.orders.application.get_order.handler import GetOrderHandler
from src.orders.application.get_order.query import GetOrderQuery
from src.orders.application.list_orders.handler import ListOrdersHandler
from src.orders.application.list_orders.query import ListOrdersQuery
from src.orders.application.start_order.command import (
    StartOrderCommand,
)
from sqlalchemy.exc import IntegrityError

from src.presentation.api.dependencies import (
    get_order_cancellation_repository,
)
from src.orders.infrastructure.sqlalchemy_order_cancellation_repository import (
    SQLAlchemyOrderCancellationRepository,
)
from src.orders.application.start_order.handler import (
    StartOrderHandler,
)
from src.orders.infrastructure.sqlalchemy_order_repository import (
    SQLAlchemyOrderRepository,
)
from src.presentation.api.dependencies import (
    get_db,
    get_order_repository,
    get_expense_repository,
    get_order_revision_repository,
)
from src.presentation.api.orders.mappers import order_to_response
from src.presentation.api.orders.schemas import (
    OrderResponse,
    OrderProfitabilityResponse,
    OrderRevisionResponse,
    ReviseOrderRequest,
)


router = APIRouter(
    prefix="/orders",
    tags=["Orders"],
)

@router.get(
    "",
    response_model=list[OrderResponse],
)
def list_orders(
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> list[OrderResponse]:
    handler = ListOrdersHandler(repository)

    orders = handler.execute(
        ListOrdersQuery()
    )

    return [
        order_to_response(order)
        for order in orders
    ]

@router.get("/page", response_model=PageResponse[OrderListItem])
def list_orders_page(
    page: int = Query(1, ge=1, le=1_000_000),
    page_size: int = Query(25, ge=1, le=100),
    search: str | None = Query(None, max_length=255),
    status: Literal["CREATED", "IN_PROGRESS", "DELIVERED", "CANCELLED"] | None = Query(None),
    customer_id: UUID | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    min_total: Decimal | None = Query(None, ge=0),
    max_total: Decimal | None = Query(None, ge=0),
    billing_status: Literal["NOT_INVOICED", "PARTIALLY_INVOICED", "FULLY_INVOICED", "PAID"] | None = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)),
) -> PageResponse[OrderListItem]:
    try:
        query = PageQuery(
            page=page, page_size=page_size, search=search, status=status,
            customer_id=customer_id, date_from=date_from, date_to=date_to,
            min_total=min_total, max_total=max_total,
            billing_status=billing_status,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    handler = ListPageHandler(SQLAlchemyListReader(db).list_orders)
    result = handler.execute(query)
    return PageResponse[OrderListItem].from_page(result)

@router.get(
    "/{order_id}",
    response_model=OrderResponse,
)
def get_order(
    order_id: UUID,
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> OrderResponse:
    handler = GetOrderHandler(repository)

    try:
        order = handler.execute(
            GetOrderQuery(
                order_id=order_id,
            )
        )

    except OrderNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        ) from error

    return order_to_response(order)

@router.patch(
    "/{order_id}/start",
    status_code=204,
)
def start_order(
    order_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )
),
) -> None:
    handler = StartOrderHandler(repository)

    try:
        handler.execute(
            StartOrderCommand(
                order_id=order_id,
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

@router.patch(
    "/{order_id}/deliver",
    status_code=204,
)
def deliver_order(
    order_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = DeliverOrderHandler(repository)

    try:
        handler.execute(
            DeliverOrderCommand(
                order_id=order_id,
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

@router.patch(
    "/{order_id}/cancel",
    status_code=204,
)
def cancel_order(
    order_id: UUID,
    request: CancelOrderRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    cancellation_repository: SQLAlchemyOrderCancellationRepository = Depends(
        get_order_cancellation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = CancelOrderHandler(
        repository=repository,
        cancellation_repository=cancellation_repository,
    )

    try:
        handler.execute(
            CancelOrderCommand(
                order_id=order_id,
                reason=request.reason,
                user_id=current_user.id,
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

    except IntegrityError as error:
        db.rollback()

        if (
            "uq_order_cancellations_order_id"
            in str(error.orig)
        ):
            raise HTTPException(
                status_code=409,
                detail="Order already cancelled",
            ) from error

        raise

    except Exception:
        db.rollback()
        raise

@router.get(
    "/{order_id}/profitability",
    response_model=OrderProfitabilityResponse,
)
def get_order_profitability(
    order_id: UUID,
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    expense_repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> OrderProfitabilityResponse:
    handler = GetOrderProfitabilityHandler(
        order_repository=order_repository,
        expense_repository=expense_repository,
    )

    try:
        result = handler.execute(
            GetOrderProfitabilityQuery(
                order_id=order_id,
            )
        )

    except OrderNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        ) from error

    return OrderProfitabilityResponse(
        revenue=result.revenue,
        expenses=result.expenses,
        profit=result.profit,
        margin=result.margin,
        currency=result.currency,
    )

@router.patch(
    "/{order_id}/paid",
    status_code=204,
)
def mark_order_as_paid(
    order_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
        )
    ),
) -> None:
    handler = MarkOrderAsPaidHandler(repository)

    try:
        handler.execute(
            MarkOrderAsPaidCommand(
                order_id=order_id,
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

@router.patch(
    "/{order_id}/revision",
    status_code=204,
)
def revise_order(
    order_id: UUID,
    request: ReviseOrderRequest,
    db: Session = Depends(get_db),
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
) -> None:
    unit_of_work = SQLAlchemyUnitOfWork(db)

    handler = ReviseOrderHandler(
        order_repository=order_repository,
        revision_repository=revision_repository,
        unit_of_work=unit_of_work,
    )

    command = ReviseOrderCommand(
    order_id=order_id,
    item_id=request.item_id,
    description=request.description,
    quantity=request.quantity,
    unit_price=request.unit_price,
    currency=request.currency,
    reason=request.reason,
    user_id=current_user.id,
    )   

    try:
        handler.execute(command)

    except OrderNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

@router.get(
    "/{order_id}/revisions",
    response_model=list[OrderRevisionResponse],
)
def list_order_revisions(
    order_id: UUID,
    repository: SQLAlchemyOrderRevisionRepository = Depends(
        get_order_revision_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> list[OrderRevisionResponse]:
    handler = ListOrderRevisionsHandler(repository)

    revisions = handler.execute(
        ListOrderRevisionsQuery(
            order_id=order_id,
        )
    )

    return [
        OrderRevisionResponse(
            id=str(revision.id),
            order_id=str(revision.order_id),
            revision_number=revision.revision_number,
            snapshot=revision.snapshot,
            reason=revision.reason,
            created_by=str(revision.created_by),
            created_at=revision.created_at,
        )
        for revision in revisions
    ]

@router.get(
    "/{order_id}/revisions/{revision_number}",
    response_model=OrderRevisionResponse,
)
def get_order_revision(
    order_id: UUID,
    revision_number: int,
    repository: SQLAlchemyOrderRevisionRepository = Depends(
        get_order_revision_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> OrderRevisionResponse:
    handler = GetOrderRevisionHandler(repository)

    try:
        revision = handler.execute(
            GetOrderRevisionQuery(
                order_id=order_id,
                revision_number=revision_number,
            )
        )

    except OrderRevisionNotFoundError as error:
        raise HTTPException(
            status_code=404,
            detail="Order revision not found",
        ) from error

    return OrderRevisionResponse(
        id=str(revision.id),
        order_id=str(revision.order_id),
        revision_number=revision.revision_number,
        snapshot=revision.snapshot,
        reason=revision.reason,
        created_by=str(revision.created_by),
        created_at=revision.created_at,
    )

@router.get(
    "/{order_id}/cancellation",
    response_model=OrderCancellationResponse | None,
)
def get_order_cancellation(
    order_id: UUID,
    repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    cancellation_repository: SQLAlchemyOrderCancellationRepository = Depends(
        get_order_cancellation_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> OrderCancellationResponse | None:
    order = repository.get_by_id(order_id)

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    cancellation = cancellation_repository.get_by_order_id(
        order_id
    )

    if cancellation is None:
        return None

    return OrderCancellationResponse(
        id=str(cancellation.id),
        order_id=str(cancellation.order_id),
        reason=cancellation.reason,
        cancelled_by=str(cancellation.cancelled_by),
        cancelled_at=cancellation.cancelled_at,
    )

