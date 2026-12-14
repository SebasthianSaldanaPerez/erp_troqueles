"""allow documents for general expenses

Revision ID: 7c079ac5fe65
Revises: 92dca1a53d1d
Create Date: 2026-12-13 18:34:49.603819

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '7c079ac5fe65'
down_revision: Union[str, Sequence[str], None] = '92dca1a53d1d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "documents",
        "order_id",
        existing_type=postgresql.UUID(as_uuid=True),
        existing_nullable=False,
        nullable=True,
    )
    op.create_check_constraint(
        "ck_documents_valid_owner",
        "documents",
        "order_id IS NOT NULL OR (expense_id IS NOT NULL AND invoice_id IS NULL AND document_type = 'EXPENSE_RECEIPT')",
    )


def downgrade() -> None:
    connection = op.get_bind()
    from sqlalchemy import text

    if connection.execute(text("SELECT 1 FROM documents WHERE order_id IS NULL LIMIT 1")).first() is not None:
        raise RuntimeError("Cannot downgrade while documents without an order exist")
    op.drop_constraint("ck_documents_valid_owner", "documents", type_="check")
    op.alter_column(
        "documents",
        "order_id",
        existing_type=postgresql.UUID(as_uuid=True),
        existing_nullable=True,
        nullable=False,
    )

