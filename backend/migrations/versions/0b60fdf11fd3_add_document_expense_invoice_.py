"""add document expense invoice associations

Revision ID: 0b60fdf11fd3
Revises: dd72f93d7a9f
Create Date: 2026-12-06 19:45:27.730479

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '0b60fdf11fd3'
down_revision: Union[str, Sequence[str], None] = 'dd72f93d7a9f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None



def upgrade() -> None:
    op.add_column(
        "documents",
        sa.Column(
            "expense_id",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )

    op.add_column(
        "documents",
        sa.Column(
            "invoice_id",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )

    op.add_column(
        "documents",
        sa.Column(
            "uploaded_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.create_foreign_key(
        "fk_documents_expense_id_expenses",
        "documents",
        "expenses",
        ["expense_id"],
        ["id"],
    )

    op.create_foreign_key(
        "fk_documents_invoice_id_invoices",
        "documents",
        "invoices",
        ["invoice_id"],
        ["id"],
    )

    op.create_check_constraint(
        "ck_documents_single_target",
        "documents",
        "expense_id IS NULL OR invoice_id IS NULL",
    )

    op.create_index(
        "ix_documents_expense_id",
        "documents",
        ["expense_id"],
    )

    op.create_index(
        "ix_documents_invoice_id",
        "documents",
        ["invoice_id"],
    )

    op.alter_column(
        "documents",
        "uploaded_at",
        existing_type=sa.DateTime(timezone=True),
        existing_nullable=True,
        server_default=sa.text("now()"),
    )


def downgrade() -> None:
    op.drop_index(
        "ix_documents_invoice_id",
        table_name="documents",
    )

    op.drop_index(
        "ix_documents_expense_id",
        table_name="documents",
    )

    op.drop_constraint(
        "ck_documents_single_target",
        "documents",
        type_="check",
    )

    op.drop_constraint(
        "fk_documents_invoice_id_invoices",
        "documents",
        type_="foreignkey",
    )

    op.drop_constraint(
        "fk_documents_expense_id_expenses",
        "documents",
        type_="foreignkey",
    )

    op.drop_column("documents", "uploaded_at")
    op.drop_column("documents", "invoice_id")
    op.drop_column("documents", "expense_id")
