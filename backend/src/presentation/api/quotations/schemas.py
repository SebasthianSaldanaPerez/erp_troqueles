from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, Field


class CreateQuotationRequest(BaseModel):
    customer_id: str
    tax_rate: Decimal
    currency: str = "MXN"


class CreateQuotationResponse(BaseModel):
    id: str


class QuotationItemResponse(BaseModel):
    id: str
    description: str
    quantity: int
    unit_price: Decimal
    currency: str
    total: Decimal


class QuotationResponse(BaseModel):
    id: str
    customer_id: str
    status: str
    tax_rate: Decimal
    currency: str
    items: list[QuotationItemResponse]
    subtotal: Decimal
    tax: Decimal
    total: Decimal
    created_by: str | None = None
    created_at: datetime | None = None

class AddQuotationItemRequest(BaseModel):
    description: str
    quantity: int
    unit_price: Decimal
    currency: str = "MXN"


class UpdateQuotationItemRequest(BaseModel):
    description: str
    quantity: int
    unit_price: Decimal
    currency: str = "MXN"


class QuotationItemCreatedResponse(BaseModel):
    id: str

class ConvertQuotationToOrderResponse(BaseModel):
    order_id: str

class RejectQuotationRequest(BaseModel):
    reason: str = Field(
        min_length=1,
        max_length=1000,
    )


class QuotationRejectionResponse(BaseModel):
    id: str
    quotation_id: str
    reason: str
    rejected_by: str
    rejected_at: datetime

class CancelQuotationRequest(BaseModel):
    reason: str = Field(
        min_length=1,
        max_length=1000,
    )


class QuotationCancellationResponse(BaseModel):
    id: str
    quotation_id: str
    reason: str
    cancelled_by: str
    cancelled_at: datetime