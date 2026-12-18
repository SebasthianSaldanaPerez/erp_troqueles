from src.documents.application.linked_document_archiver import LinkedDocumentArchiver
from src.expenses.application.errors import ExpenseNotFoundError
from src.expenses.domain.expense_repository import ExpenseRepository

from .command import CancelExpenseCommand


class CancelExpenseHandler:

    def __init__(
        self,
        repository: ExpenseRepository,
        document_archiver: LinkedDocumentArchiver,
    ):
        self._repository = repository
        self._document_archiver = document_archiver

    def execute(self, command: CancelExpenseCommand) -> None:
        expense = self._repository.get_by_id_for_update(command.expense_id)

        if expense is None:
            raise ExpenseNotFoundError(
                f"Expense {command.expense_id} was not found"
            )

        expense.cancel()
        self._repository.save(expense)
        self._document_archiver.archive_by_expense_id(expense.id)
