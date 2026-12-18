from uuid import UUID

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from src.expenses.application.list_company_expenses.handler import (
    CompanyExpensesPage,
    ExpenseAmountSummary,
)
from src.expenses.application.list_company_expenses.query import (
    ListCompanyExpensesQuery,
)
from src.expenses.domain.expense import (
    Expense,
    ExpenseCategory,
    ExpenseStatus,
)
from src.expenses.domain.expense_repository import ExpenseRepository
from src.infrastructure.database.models.expense_model import ExpenseModel
from src.shared.domain.value_objects.money import Money


class SQLAlchemyExpenseRepository(ExpenseRepository):
    def __init__(self, session: Session):
        self._session = session

    def save(self, expense: Expense) -> None:
        model = self._session.get(
            ExpenseModel,
            expense.id,
        )

        if model is None:
            model = ExpenseModel(
                id=expense.id,
                order_id=expense.order_id,
                description=expense.description,
                amount=expense.amount.amount,
                currency=expense.amount.currency,
                category=expense.category.value,
                expense_date=expense.expense_date,
                supplier_id=expense.supplier_id,
                notes=expense.notes,
                status=expense.status.value,
                created_by=expense.created_by,
            )

            self._session.add(model)
            return

        model.description = expense.description
        model.amount = expense.amount.amount
        model.currency = expense.amount.currency
        model.category = expense.category.value
        model.expense_date = expense.expense_date
        model.supplier_id = expense.supplier_id
        model.notes = expense.notes
        model.status = expense.status.value

    def get_by_id(self, expense_id: UUID) -> Expense | None:
        model = self._session.get(ExpenseModel, expense_id)

        if model is None:
            return None

        return self._to_domain(model)

    def list_by_order_id(self, order_id: UUID) -> list[Expense]:
        statement = select(ExpenseModel).where(
            ExpenseModel.order_id == order_id
        )

        models = self._session.scalars(statement).all()

        return [self._to_domain(model) for model in models]

    def get_by_id_for_update(self, expense_id: UUID) -> Expense | None:
        statement = (
            select(ExpenseModel)
            .where(ExpenseModel.id == expense_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        model = self._session.scalars(statement).one_or_none()
        return self._to_domain(model) if model is not None else None

    def list_page(
        self,
        query: ListCompanyExpensesQuery,
    ) -> CompanyExpensesPage:
        conditions = []

        if query.scope == "GENERAL":
            conditions.append(ExpenseModel.order_id.is_(None))
        elif query.scope == "ORDER":
            conditions.append(ExpenseModel.order_id.is_not(None))

        if query.search and query.search.strip():
            conditions.append(
                ExpenseModel.description.ilike(
                    f"%{query.search.strip()}%"
                )
            )

        if query.date_from is not None:
            conditions.append(
                ExpenseModel.expense_date >= query.date_from
            )

        if query.date_to is not None:
            conditions.append(
                ExpenseModel.expense_date <= query.date_to
            )

        if query.status is not None:
            conditions.append(
                ExpenseModel.status == query.status.value
            )

        if query.category is not None:
            conditions.append(
                ExpenseModel.category == query.category.value
            )

        if query.currency:
            conditions.append(
                ExpenseModel.currency == query.currency.upper()
            )

        if query.supplier_id is not None:
            conditions.append(
                ExpenseModel.supplier_id == query.supplier_id
            )

        total_statement = select(func.count()).select_from(
            ExpenseModel
        ).where(*conditions)
        total = self._session.scalar(total_statement) or 0

        statement = (
            select(ExpenseModel)
            .where(*conditions)
            .order_by(
                ExpenseModel.expense_date.desc(),
                ExpenseModel.id.desc(),
            )
            .offset((query.page - 1) * query.page_size)
            .limit(query.page_size)
        )
        models = self._session.scalars(statement).all()

        scope_expression = case(
            (ExpenseModel.order_id.is_(None), "GENERAL"),
            else_="ORDER",
        )

        amount_statement = (
            select(
                scope_expression,
                ExpenseModel.currency,
                func.sum(ExpenseModel.amount),
            )
            .where(
                *conditions,
                ExpenseModel.status == ExpenseStatus.REGISTERED.value,
            )
            .group_by(
                scope_expression,
                ExpenseModel.currency,
            )
        )

        totals = [
            ExpenseAmountSummary(
                scope=scope,
                currency=currency,
                amount=amount,
            )
            for scope, currency, amount in self._session.execute(
                amount_statement
            ).all()
        ]

        return CompanyExpensesPage(
            items=[self._to_domain(model) for model in models],
            total=total,
            page=query.page,
            page_size=query.page_size,
            totals=totals,
        )

    @staticmethod
    def _to_domain(model: ExpenseModel) -> Expense:
        return Expense(
            expense_id=model.id,
            order_id=model.order_id,
            description=model.description,
            amount=Money(
                amount=model.amount,
                currency=model.currency,
            ),
            category=ExpenseCategory(model.category),
            expense_date=model.expense_date,
            supplier_id=model.supplier_id,
            notes=model.notes,
            status=ExpenseStatus(model.status),
            created_by=model.created_by,
            created_at=model.created_at,
        )
