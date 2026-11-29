"""add creation audit fields to quotations and orders

Revision ID: 4603ca8ba81c
Revises: 4134c17f1329
Create Date: 2026-11-29 13:31:09.923298

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '4603ca8ba81c'
down_revision: Union[str, Sequence[str], None] = '4134c17f1329'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "quotations",
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )

    op.add_column(
        "quotations",
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.create_foreign_key(
        "fk_quotations_created_by_users",
        "quotations",
        "users",
        ["created_by"],
        ["id"],
    )

    op.alter_column(
        "quotations",
        "created_at",
        server_default=sa.text("CURRENT_TIMESTAMP"),
    )

    op.add_column(
        "orders",
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )

    op.add_column(
        "orders",
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.create_foreign_key(
        "fk_orders_created_by_users",
        "orders",
        "users",
        ["created_by"],
        ["id"],
    )

    op.alter_column(
        "orders",
        "created_at",
        server_default=sa.text("CURRENT_TIMESTAMP"),
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_orders_created_by_users",
        "orders",
        type_="foreignkey",
    )

    op.drop_column("orders", "created_at")
    op.drop_column("orders", "created_by")

    op.drop_constraint(
        "fk_quotations_created_by_users",
        "quotations",
        type_="foreignkey",
    )

    op.drop_column("quotations", "created_at")
    op.drop_column("quotations", "created_by")