from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.infrastructure.database.models.quotation_cancellation_model import (
    QuotationCancellationModel,
)
from src.quotations.domain.quotation_cancellation import (
    QuotationCancellation,
)
from src.quotations.domain.quotation_cancellation_repository import (
    QuotationCancellationRepository,
)


class SQLAlchemyQuotationCancellationRepository(
    QuotationCancellationRepository
):

    def __init__(self, session: Session):
        self._session = session

    def save(
        self,
        cancellation: QuotationCancellation,
    ) -> None:
        model = QuotationCancellationModel(
            id=cancellation.id,
            quotation_id=cancellation.quotation_id,
            reason=cancellation.reason,
            cancelled_by=cancellation.cancelled_by,
            cancelled_at=cancellation.cancelled_at,
        )

        self._session.add(model)

    def get_by_quotation_id(
        self,
        quotation_id: UUID,
    ) -> QuotationCancellation | None:
        statement = select(
            QuotationCancellationModel
        ).where(
            QuotationCancellationModel.quotation_id
            == quotation_id
        )

        model = self._session.scalar(statement)

        if model is None:
            return None

        return QuotationCancellation(
            id=model.id,
            quotation_id=model.quotation_id,
            reason=model.reason,
            cancelled_by=model.cancelled_by,
            cancelled_at=model.cancelled_at,
        )