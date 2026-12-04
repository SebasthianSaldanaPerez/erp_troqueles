"""add order cancellations

Revision ID: c8be2ad17c7a
Revises: c806fedc2ff8
Create Date: 2026-12-03 18:34:48.922972

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'c8be2ad17c7a'
down_revision: Union[str, Sequence[str], None] = 'c806fedc2ff8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "order_cancellations",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
        ),
        sa.Column(
            "order_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("orders.id"),
            nullable=False,
        ),
        sa.Column(
            "reason",
            sa.String(length=1000),
            nullable=False,
        ),
        sa.Column(
            "cancelled_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id"),
            nullable=False,
        ),
        sa.Column(
            "cancelled_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.UniqueConstraint(
            "order_id",
            name="uq_order_cancellations_order_id",
        ),
        sa.CheckConstraint(
            "length(btrim(reason)) > 0",
            name="ck_order_cancellations_reason_nonblank",
        ),
    )


def downgrade() -> None:
    op.drop_table("order_cancellations")