from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from src.expenses.application.list_company_expenses.handler import ListCompanyExpensesHandler
from src.expenses.application.list_company_expenses.query import ListCompanyExpensesQuery
from src.expenses.domain.expense import ExpenseCategory, ExpenseStatus
from src.expenses.application.cancel_expense.command import (
    CancelExpenseCommand,
)
from src.expenses.application.cancel_expense.handler import (
    CancelExpenseHandler,
)
from src.expenses.application.errors import ExpenseNotFoundError
from src.expenses.application.list_expenses_by_order.handler import (
    ListExpensesByOrderHandler,
)
from src.expenses.application.list_expenses_by_order.query import (
    ListExpensesByOrderQuery,
)
from src.presentation.api.security import require_roles
from src.users.domain.user import User, UserRole
from src.expenses.application.register_expense.command import (
    RegisterExpenseCommand,
)
from src.expenses.application.register_expense.handler import (
    RegisterExpenseHandler,
)
from src.expenses.infrastructure.sqlalchemy_expense_repository import (
    SQLAlchemyExpenseRepository,
)
from src.orders.application.errors import OrderNotFoundError
from src.orders.infrastructure.sqlalchemy_order_repository import (
    SQLAlchemyOrderRepository,
)
from src.presentation.api.dependencies import (
    get_db,
    get_expense_repository,
    get_order_repository,
)
from src.presentation.api.expenses.mappers import expense_to_response
from src.presentation.api.expenses.schemas import (
    CompanyExpensesPageResponse,
    ExpenseResponse,
    ExpenseTotalResponse,
    RegisterExpenseRequest,
    RegisterExpenseResponse,
)

router = APIRouter(
    tags=["Expenses"],
)

@router.post(
    "/orders/{order_id}/expenses",
    response_model=RegisterExpenseResponse,
    status_code=201,
)
def register_expense(
    order_id: UUID,
    request: RegisterExpenseRequest,
    db: Session = Depends(get_db),
    expense_repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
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
) -> RegisterExpenseResponse:
    handler = RegisterExpenseHandler(
        expense_repository=expense_repository,
        order_repository=order_repository,
    )

    command = RegisterExpenseCommand(
        order_id=order_id,
        description=request.description,
        amount=request.amount,
        currency=request.currency,
        category=request.category,
        expense_date=request.expense_date,
        user_id=current_user.id,
        supplier_id=(
            UUID(request.supplier_id)
            if request.supplier_id
            else None
        ),
        notes=request.notes,
    )

    try:
        expense_id = handler.execute(command)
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

    return RegisterExpenseResponse(
        id=str(expense_id),
    )

@router.get(
    "/orders/{order_id}/expenses",
    response_model=list[ExpenseResponse],
)
def list_expenses_by_order(
    order_id: UUID,
    repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
        UserRole.VIEWER,
    )
),
) -> list[ExpenseResponse]:
    handler = ListExpensesByOrderHandler(repository)

    expenses = handler.execute(
        ListExpensesByOrderQuery(
            order_id=order_id,
        )
    )

    return [
        expense_to_response(expense)
        for expense in expenses
    ]

@router.patch(
    "/expenses/{expense_id}/cancel",
    status_code=204,
)
def cancel_expense(
    expense_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    current_user: User = Depends(
    require_roles(
        UserRole.ADMIN,
        UserRole.OPERATOR,
    )
),
) -> None:
    handler = CancelExpenseHandler(repository)

    try:
        handler.execute(
            CancelExpenseCommand(
                expense_id=expense_id,
            )
        )

        db.commit()

    except ExpenseNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="Expense not found",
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

@router.post(
    "/expenses",
    response_model=RegisterExpenseResponse,
    status_code=201,
)
def register_general_expense(
    request: RegisterExpenseRequest,
    db: Session = Depends(get_db),
    expense_repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    order_repository: SQLAlchemyOrderRepository = Depends(
        get_order_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN, UserRole.OPERATOR)
    ),
) -> RegisterExpenseResponse:
    handler = RegisterExpenseHandler(
        expense_repository=expense_repository,
        order_repository=order_repository,
    )

    command = RegisterExpenseCommand(
        order_id=None,
        description=request.description,
        amount=request.amount,
        currency=request.currency,
        category=request.category,
        expense_date=request.expense_date,
        user_id=current_user.id,
        supplier_id=(
            UUID(request.supplier_id)
            if request.supplier_id
            else None
        ),
        notes=request.notes,
    )

    try:
        expense_id = handler.execute(command)
        db.commit()
    except ValueError as error:
        db.rollback()
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception:
        db.rollback()
        raise

    return RegisterExpenseResponse(id=str(expense_id))


@router.get(
    "/expenses",
    response_model=CompanyExpensesPageResponse,
)
def list_company_expenses(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    scope: Literal["ALL", "ORDER", "GENERAL"] = "ALL",
    search: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    status: ExpenseStatus | None = None,
    category: ExpenseCategory | None = None,
    currency: str | None = None,
    supplier_id: UUID | None = None,
    repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> CompanyExpensesPageResponse:
    handler = ListCompanyExpensesHandler(repository)

    try:
        page_data = handler.execute(
            ListCompanyExpensesQuery(
                page=page,
                page_size=page_size,
                scope=scope,
                search=search,
                date_from=date_from,
                date_to=date_to,
                status=status,
                category=category,
                currency=currency,
                supplier_id=supplier_id,
            )
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    return CompanyExpensesPageResponse(
        items=[
            expense_to_response(expense)
            for expense in page_data.items
        ],
        total=page_data.total,
        page=page_data.page,
        page_size=page_data.page_size,
        total_pages=(
            page_data.total + page_data.page_size - 1
        ) // page_data.page_size,
        totals=[
            ExpenseTotalResponse(
                scope=summary.scope,
                currency=summary.currency,
                amount=summary.amount,
            )
            for summary in page_data.totals
        ],
    )
