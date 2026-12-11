from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Date, DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from src.infrastructure.database.base import Base


class InvoiceCorrectionModel(Base):
    __tablename__ = "invoice_corrections"

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
    )

    invoice_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("invoices.id"),
        nullable=False,
        index=True,
    )

    old_folio: Mapped[str] = mapped_column(String(255), nullable=False)
    new_folio: Mapped[str] = mapped_column(String(255), nullable=False)
    old_invoice_date: Mapped[date] = mapped_column(Date, nullable=False)
    new_invoice_date: Mapped[date] = mapped_column(Date, nullable=False)
    old_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    new_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False)
    reason: Mapped[str] = mapped_column(String(1000), nullable=False)

    corrected_by: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False,
    )

    corrected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
