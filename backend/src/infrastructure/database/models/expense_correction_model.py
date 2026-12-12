from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Date, DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from src.infrastructure.database.base import Base


class ExpenseCorrectionModel(Base):
    __tablename__ = "expense_corrections"

    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
    )

    expense_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("expenses.id"),
        nullable=False,
        index=True,
    )

    old_description: Mapped[str] = mapped_column(String(500), nullable=False)
    new_description: Mapped[str] = mapped_column(String(500), nullable=False)
    old_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    new_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False)
    old_category: Mapped[str] = mapped_column(String(50), nullable=False)
    new_category: Mapped[str] = mapped_column(String(50), nullable=False)
    old_expense_date: Mapped[date] = mapped_column(Date, nullable=False)
    new_expense_date: Mapped[date] = mapped_column(Date, nullable=False)

    old_supplier_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=True,
    )
    new_supplier_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=True,
    )
    old_notes: Mapped[str | None] = mapped_column(String, nullable=True)
    new_notes: Mapped[str | None] = mapped_column(String, nullable=True)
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
