from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.infrastructure.database.models.invoice_correction_model import (
    InvoiceCorrectionModel,
)
from src.invoices.domain.invoice_correction import InvoiceCorrection
from src.invoices.domain.invoice_correction_repository import InvoiceCorrectionRepository


class SQLAlchemyInvoiceCorrectionRepository(InvoiceCorrectionRepository):
    def __init__(self, session: Session):
        self._session = session

    def save(self, correction: InvoiceCorrection) -> None:
        self._session.add(
            InvoiceCorrectionModel(
                id=correction.id,
                invoice_id=correction.invoice_id,
                old_folio=correction.old_folio,
                new_folio=correction.new_folio,
                old_invoice_date=correction.old_invoice_date,
                new_invoice_date=correction.new_invoice_date,
                old_total=correction.old_total,
                new_total=correction.new_total,
                currency=correction.currency,
                reason=correction.reason,
                corrected_by=correction.corrected_by,
            )
        )

    def list_by_invoice_id(self, invoice_id: UUID) -> list[InvoiceCorrection]:
        models = self._session.scalars(
            select(InvoiceCorrectionModel)
            .where(InvoiceCorrectionModel.invoice_id == invoice_id)
            .order_by(
                InvoiceCorrectionModel.corrected_at.desc(),
                InvoiceCorrectionModel.id.desc(),
            )
        ).all()

        return [
            InvoiceCorrection(
                id=model.id,
                invoice_id=model.invoice_id,
                old_folio=model.old_folio,
                new_folio=model.new_folio,
                old_invoice_date=model.old_invoice_date,
                new_invoice_date=model.new_invoice_date,
                old_total=model.old_total,
                new_total=model.new_total,
                currency=model.currency,
                reason=model.reason,
                corrected_by=model.corrected_by,
                corrected_at=model.corrected_at,
            )
            for model in models
        ]
