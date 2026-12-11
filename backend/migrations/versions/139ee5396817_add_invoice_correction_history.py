"""add invoice correction history

Revision ID: 139ee5396817
Revises: 56deace12bc3
Create Date: 2026-12-10 19:54:53.675388

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '139ee5396817'
down_revision: Union[str, Sequence[str], None] = '56deace12bc3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "invoice_corrections",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("invoice_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("old_folio", sa.String(length=255), nullable=False),
        sa.Column("new_folio", sa.String(length=255), nullable=False),
        sa.Column("old_invoice_date", sa.Date(), nullable=False),
        sa.Column("new_invoice_date", sa.Date(), nullable=False),
        sa.Column("old_total", sa.Numeric(14, 2), nullable=False),
        sa.Column("new_total", sa.Numeric(14, 2), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False),
        sa.Column("reason", sa.String(length=1000), nullable=False),
        sa.Column("corrected_by", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "corrected_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"]),
        sa.ForeignKeyConstraint(["corrected_by"], ["users.id"]),
    )
    op.create_index(
        "ix_invoice_corrections_invoice_id",
        "invoice_corrections",
        ["invoice_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_invoice_corrections_invoice_id",
        table_name="invoice_corrections",
    )
    op.drop_table("invoice_corrections")