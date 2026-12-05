"""add expense creation metadata

Revision ID: dd72f93d7a9f
Revises: c8be2ad17c7a
Create Date: 2026-12-04 22:33:58.808364

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'dd72f93d7a9f'
down_revision: Union[str, Sequence[str], None] = 'c8be2ad17c7a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "expenses",
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )

    op.add_column(
        "expenses",
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.create_foreign_key(
        "fk_expenses_created_by_users",
        "expenses",
        "users",
        ["created_by"],
        ["id"],
    )

    op.alter_column(
        "expenses",
        "created_at",
        existing_type=sa.DateTime(timezone=True),
        server_default=sa.text("now()"),
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_expenses_created_by_users",
        "expenses",
        type_="foreignkey",
    )

    op.drop_column("expenses", "created_at")
    op.drop_column("expenses", "created_by")