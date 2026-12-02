"""repair quotation cancellations table

Revision ID: c806fedc2ff8
Revises: 89aa37599c11
Create Date: 2026-12-01 19:14:22.770123

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'c806fedc2ff8'
down_revision: Union[str, Sequence[str], None] = '89aa37599c11'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "quotation_cancellations",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
        ),
        sa.Column(
            "quotation_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("quotations.id"),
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
            "quotation_id",
            name="uq_quotation_cancellations_quotation_id",
        ),
        sa.CheckConstraint(
            "length(btrim(reason)) > 0",
            name="ck_quotation_cancellations_reason_nonblank",
        ),
    )


def downgrade() -> None:
    op.drop_table("quotation_cancellations")
