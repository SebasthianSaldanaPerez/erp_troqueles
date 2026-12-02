from src.quotations.application.errors import QuotationNotFoundError
from src.quotations.domain.quotation_cancellation import (
    QuotationCancellation,
)
from src.quotations.domain.quotation_cancellation_repository import (
    QuotationCancellationRepository,
)
from src.quotations.domain.quotation_repository import (
    QuotationRepository,
)

from .command import CancelQuotationCommand


class CancelQuotationHandler:

    def __init__(
        self,
        repository: QuotationRepository,
        cancellation_repository: QuotationCancellationRepository,
    ):
        self._repository = repository
        self._cancellation_repository = cancellation_repository

    def execute(
        self,
        command: CancelQuotationCommand,
    ) -> None:
        quotation = self._repository.get_by_id(
            command.quotation_id
        )

        if quotation is None:
            raise QuotationNotFoundError(
                f"Quotation {command.quotation_id} was not found"
            )

        cancellation = QuotationCancellation.create(
            quotation_id=quotation.id,
            reason=command.reason,
            cancelled_by=command.user_id,
        )

        quotation.cancel()

        self._repository.save(quotation)
        self._cancellation_repository.save(cancellation)