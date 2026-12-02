from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.infrastructure.database.models.quotation_rejection_model import (
    QuotationRejectionModel,
)
from src.quotations.domain.quotation_rejection import (
    QuotationRejection,
)
from src.quotations.domain.quotation_rejection_repository import (
    QuotationRejectionRepository,
)


class SQLAlchemyQuotationRejectionRepository(
    QuotationRejectionRepository
):

    def __init__(self, session: Session):
        self._session = session

    def save(
        self,
        rejection: QuotationRejection,
    ) -> None:
        model = QuotationRejectionModel(
            id=rejection.id,
            quotation_id=rejection.quotation_id,
            reason=rejection.reason,
            rejected_by=rejection.rejected_by,
            rejected_at=rejection.rejected_at,
        )

        self._session.add(model)

    def list_by_quotation_id(
        self,
        quotation_id: UUID,
    ) -> list[QuotationRejection]:
        statement = (
            select(QuotationRejectionModel)
            .where(
                QuotationRejectionModel.quotation_id
                == quotation_id
            )
            .order_by(
                QuotationRejectionModel.rejected_at,
                QuotationRejectionModel.id,
            )
        )

        models = self._session.scalars(statement).all()

        return [
            QuotationRejection(
                id=model.id,
                quotation_id=model.quotation_id,
                reason=model.reason,
                rejected_by=model.rejected_by,
                rejected_at=model.rejected_at,
            )
            for model in models
        ]