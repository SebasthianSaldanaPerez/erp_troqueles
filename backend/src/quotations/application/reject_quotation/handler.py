from src.quotations.application.errors import QuotationNotFoundError
from src.quotations.domain.quotation_rejection import QuotationRejection
from src.quotations.domain.quotation_rejection_repository import (
    QuotationRejectionRepository,
)
from src.quotations.domain.quotation_repository import (
    QuotationRepository,
)

from .command import RejectQuotationCommand


class RejectQuotationHandler:

    def __init__(
        self,
        repository: QuotationRepository,
        rejection_repository: QuotationRejectionRepository,
    ):
        self._repository = repository
        self._rejection_repository = rejection_repository

    def execute(
        self,
        command: RejectQuotationCommand,
    ) -> None:
        quotation = self._repository.get_by_id(
            command.quotation_id
        )

        if quotation is None:
            raise QuotationNotFoundError(
                f"Quotation {command.quotation_id} was not found"
            )

        rejection = QuotationRejection.create(
            quotation_id=quotation.id,
            reason=command.reason,
            rejected_by=command.user_id,
        )

        quotation.reject()

        self._repository.save(quotation)
        self._rejection_repository.save(rejection)