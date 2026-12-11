from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID


@dataclass(frozen=True)
class InvoiceCorrection:
    id: UUID
    invoice_id: UUID
    old_folio: str
    new_folio: str
    old_invoice_date: date
    new_invoice_date: date
    old_total: Decimal
    new_total: Decimal
    currency: str
    reason: str
    corrected_by: UUID
    corrected_at: datetime | None = None
