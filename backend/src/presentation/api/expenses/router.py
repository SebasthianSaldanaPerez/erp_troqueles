from datetime import date
from sqlalchemy.exc import IntegrityError
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from src.documents.application.linked_document_archiver import LinkedDocumentArchiver
from src.expenses.application.correct_expense.command import CorrectExpenseCommand
from src.expenses.infrastructure.sqlalchemy_expense_correction_repository import (
    SQLAlchemyExpenseCorrectionRepository,
)
from src.expenses.application.correct_expense.handler import CorrectExpenseHandler
from src.infrastructure.database.unit_of_work import SQLAlchemyUnitOfWork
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
    get_expense_correction_repository,
    get_expense_repository,
    get_linked_document_archiver,
    get_order_repository,
)
from src.presentation.api.expenses.mappers import expense_to_response
from src.presentation.api.expenses.schemas import (
    CompanyExpensesPageResponse,
    CorrectExpenseRequest,
    ExpenseCorrectionResponse,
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
    handler = CancelExpenseHandler(repository=repository,
    document_archiver=document_archiver,)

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

@router.patch(
    "/expenses/{expense_id}/correct",
    status_code=204,
)
def correct_expense(
    expense_id: UUID,
    request: CorrectExpenseRequest,
    db: Session = Depends(get_db),
    expense_repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    correction_repository: SQLAlchemyExpenseCorrectionRepository = Depends(
        get_expense_correction_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN, UserRole.OPERATOR)
    ),
) -> None:
    handler = CorrectExpenseHandler(
        expense_repository=expense_repository,
        correction_repository=correction_repository,
        unit_of_work=SQLAlchemyUnitOfWork(db),
    )

    try:
        handler.execute(
            CorrectExpenseCommand(
                expense_id=expense_id,
                description=request.description,
                amount=request.amount,
                category=request.category,
                expense_date=request.expense_date,
                supplier_id=request.supplier_id,
                notes=request.notes,
                reason=request.reason,
                corrected_by=current_user.id,
            )
        )
    except ExpenseNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        db.rollback()
        raise HTTPException(status_code=422, detail=str(error)) from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=422,
            detail="Invalid referenced supplier or database constraint",
        ) from error
    except Exception:
        db.rollback()
        raise


@router.get(
    "/expenses/{expense_id}/corrections",
    response_model=list[ExpenseCorrectionResponse],
)
def list_expense_corrections(
    expense_id: UUID,
    expense_repository: SQLAlchemyExpenseRepository = Depends(
        get_expense_repository
    ),
    correction_repository: SQLAlchemyExpenseCorrectionRepository = Depends(
        get_expense_correction_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> list[ExpenseCorrectionResponse]:
    expense = expense_repository.get_by_id(expense_id)

    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")

    corrections = correction_repository.list_by_expense_id(expense_id)

    return [
        ExpenseCorrectionResponse(
            id=str(correction.id),
            expense_id=str(correction.expense_id),
            old_description=correction.old_description,
            new_description=correction.new_description,
            old_amount=correction.old_amount,
            new_amount=correction.new_amount,
            currency=correction.currency,
            old_category=correction.old_category.value,
            new_category=correction.new_category.value,
            old_expense_date=correction.old_expense_date,
            new_expense_date=correction.new_expense_date,
            old_supplier_id=(
                str(correction.old_supplier_id)
                if correction.old_supplier_id is not None
                else None
            ),
            new_supplier_id=(
                str(correction.new_supplier_id)
                if correction.new_supplier_id is not None
                else None
            ),
            old_notes=correction.old_notes,
            new_notes=correction.new_notes,
            reason=correction.reason,
            corrected_by=str(correction.corrected_by),
            corrected_at=correction.corrected_at,
        )
        for correction in corrections
    ]
