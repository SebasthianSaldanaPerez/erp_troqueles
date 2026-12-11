from src.expenses.domain.expense import Expense
from src.presentation.api.expenses.schemas import ExpenseResponse


def expense_to_response(expense: Expense) -> ExpenseResponse:
    return ExpenseResponse(
        id=str(expense.id),
        order_id=(
            str(expense.order_id)
            if expense.order_id is not None
            else None
        ),
        description=expense.description,
        amount=expense.amount.amount,
        currency=expense.amount.currency,
        category=expense.category.value,
        expense_date=expense.expense_date,
        supplier_id=(
            str(expense.supplier_id)
            if expense.supplier_id
            else None
        ),
        notes=expense.notes,
        status=expense.status.value,
        created_by=(
            str(expense.created_by)
            if expense.created_by is not None
            else None
        ),
        created_at=expense.created_at,
    )