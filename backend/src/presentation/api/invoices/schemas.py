from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel


class RegisterInvoiceRequest(BaseModel):
    folio: str
    invoice_date: date
    total: Decimal
    currency: str = "MXN"


class RegisterInvoiceResponse(BaseModel):
    id: str


class InvoiceResponse(BaseModel):
    id: str
    order_id: str
    folio: str
    invoice_date: date
    total: Decimal
    currency: str
    status: str

class CorrectInvoiceRequest(BaseModel):
    folio: str
    invoice_date: date
    total: Decimal
    reason: str


class InvoiceCorrectionResponse(BaseModel):
    id: str
    invoice_id: str
    old_folio: str
    new_folio: str
    old_invoice_date: date
    new_invoice_date: date
    old_total: Decimal
    new_total: Decimal
    currency: str
    reason: str
    corrected_by: str
    corrected_at: datetime
