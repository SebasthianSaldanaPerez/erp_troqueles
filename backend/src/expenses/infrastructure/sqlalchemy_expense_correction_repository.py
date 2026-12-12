from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.expenses.domain.expense import ExpenseCategory
from src.expenses.domain.expense_correction import ExpenseCorrection
from src.expenses.domain.expense_correction_repository import (
    ExpenseCorrectionRepository,
)
from src.infrastructure.database.models.expense_correction_model import (
    ExpenseCorrectionModel,
)


class SQLAlchemyExpenseCorrectionRepository(ExpenseCorrectionRepository):
    def __init__(self, session: Session):
        self._session = session

    def save(self, correction: ExpenseCorrection) -> None:
        self._session.add(
            ExpenseCorrectionModel(
                id=correction.id,
                expense_id=correction.expense_id,
                old_description=correction.old_description,
                new_description=correction.new_description,
                old_amount=correction.old_amount,
                new_amount=correction.new_amount,
                currency=correction.currency,
                old_category=correction.old_category.value,
                new_category=correction.new_category.value,
                old_expense_date=correction.old_expense_date,
                new_expense_date=correction.new_expense_date,
                old_supplier_id=correction.old_supplier_id,
                new_supplier_id=correction.new_supplier_id,
                old_notes=correction.old_notes,
                new_notes=correction.new_notes,
                reason=correction.reason,
                corrected_by=correction.corrected_by,
            )
        )

    def list_by_expense_id(self, expense_id: UUID) -> list[ExpenseCorrection]:
        models = self._session.scalars(
            select(ExpenseCorrectionModel)
            .where(ExpenseCorrectionModel.expense_id == expense_id)
            .order_by(
                ExpenseCorrectionModel.corrected_at.desc(),
                ExpenseCorrectionModel.id.desc(),
            )
        ).all()

        return [
            ExpenseCorrection(
                id=model.id,
                expense_id=model.expense_id,
                old_description=model.old_description,
                new_description=model.new_description,
                old_amount=model.old_amount,
                new_amount=model.new_amount,
                currency=model.currency,
                old_category=ExpenseCategory(model.old_category),
                new_category=ExpenseCategory(model.new_category),
                old_expense_date=model.old_expense_date,
                new_expense_date=model.new_expense_date,
                old_supplier_id=model.old_supplier_id,
                new_supplier_id=model.new_supplier_id,
                old_notes=model.old_notes,
                new_notes=model.new_notes,
                reason=model.reason,
                corrected_by=model.corrected_by,
                corrected_at=model.corrected_at,
            )
            for model in models
        ]
