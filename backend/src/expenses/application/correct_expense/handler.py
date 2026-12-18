from uuid import UUID, uuid4

from src.expenses.application.errors import ExpenseNotFoundError
from src.expenses.domain.expense_correction import ExpenseCorrection
from src.expenses.domain.expense_correction_repository import (
    ExpenseCorrectionRepository,
)
from src.expenses.domain.expense_repository import ExpenseRepository
from src.shared.application.unit_of_work import UnitOfWork
from src.shared.domain.value_objects.money import Money

from .command import CorrectExpenseCommand


class CorrectExpenseHandler:
    def __init__(
        self,
        expense_repository: ExpenseRepository,
        correction_repository: ExpenseCorrectionRepository,
        unit_of_work: UnitOfWork,
    ):
        self._expense_repository = expense_repository
        self._correction_repository = correction_repository
        self._unit_of_work = unit_of_work

    def execute(self, command: CorrectExpenseCommand) -> UUID:
        reason = command.reason.strip()

        if not reason or len(reason) > 1000:
            raise ValueError("Correction reason must contain 1 to 1000 characters")

        with self._unit_of_work:
            expense = self._expense_repository.get_by_id_for_update(command.expense_id)

            if expense is None:
                raise ExpenseNotFoundError(
                    f"Expense {command.expense_id} was not found"
                )

            old_description = expense.description
            old_amount = expense.amount.amount
            old_category = expense.category
            old_expense_date = expense.expense_date
            old_supplier_id = expense.supplier_id
            old_notes = expense.notes

            expense.correct(
                description=command.description,
                amount=Money(
                    amount=command.amount,
                    currency=expense.amount.currency,
                ),
                category=command.category,
                expense_date=command.expense_date,
                supplier_id=command.supplier_id,
                notes=command.notes,
            )

            correction = ExpenseCorrection(
                id=uuid4(),
                expense_id=expense.id,
                old_description=old_description,
                new_description=expense.description,
                old_amount=old_amount,
                new_amount=expense.amount.amount,
                currency=expense.amount.currency,
                old_category=old_category,
                new_category=expense.category,
                old_expense_date=old_expense_date,
                new_expense_date=expense.expense_date,
                old_supplier_id=old_supplier_id,
                new_supplier_id=expense.supplier_id,
                old_notes=old_notes,
                new_notes=expense.notes,
                reason=reason,
                corrected_by=command.corrected_by,
            )

            self._expense_repository.save(expense)
            self._correction_repository.save(correction)
            self._unit_of_work.commit()

            return correction.id
