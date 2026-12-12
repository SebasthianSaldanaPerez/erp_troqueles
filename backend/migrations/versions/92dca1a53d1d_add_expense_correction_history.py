"""add expense correction history

Revision ID: 92dca1a53d1d
Revises: 139ee5396817
Create Date: 2026-12-11 19:37:17.436945

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '92dca1a53d1d'
down_revision: Union[str, Sequence[str], None] = '139ee5396817'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "expense_corrections",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("expense_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("old_description", sa.String(500), nullable=False),
        sa.Column("new_description", sa.String(500), nullable=False),
        sa.Column("old_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("new_amount", sa.Numeric(14, 2), nullable=False),
        sa.Column("currency", sa.String(10), nullable=False),
        sa.Column("old_category", sa.String(50), nullable=False),
        sa.Column("new_category", sa.String(50), nullable=False),
        sa.Column("old_expense_date", sa.Date(), nullable=False),
        sa.Column("new_expense_date", sa.Date(), nullable=False),
        sa.Column("old_supplier_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("new_supplier_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("old_notes", sa.String(), nullable=True),
        sa.Column("new_notes", sa.String(), nullable=True),
        sa.Column("reason", sa.String(1000), nullable=False),
        sa.Column("corrected_by", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "corrected_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["expense_id"], ["expenses.id"]),
        sa.ForeignKeyConstraint(["corrected_by"], ["users.id"]),
    )

    op.create_index(
        "ix_expense_corrections_expense_id",
        "expense_corrections",
        ["expense_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_expense_corrections_expense_id",
        table_name="expense_corrections",
    )
    op.drop_table("expense_corrections")
