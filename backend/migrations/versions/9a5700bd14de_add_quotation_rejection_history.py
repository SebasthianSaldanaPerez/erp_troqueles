"""add quotation rejection history

Revision ID: 9a5700bd14de
Revises: 4603ca8ba81c
Create Date: 2026-12-01 18:35:24.494261

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '9a5700bd14de'
down_revision: Union[str, Sequence[str], None] = '4603ca8ba81c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "quotation_rejections",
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
            "rejected_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id"),
            nullable=False,
        ),
        sa.Column(
            "rejected_at",
            sa.DateTime(timezone=True),
            nullable=False,
        ),
        sa.CheckConstraint(
            "length(btrim(reason)) > 0",
            name="ck_quotation_rejections_reason_nonblank",
        ),
    )

    op.create_index(
        "ix_quotation_rejections_quotation_id_rejected_at",
        "quotation_rejections",
        ["quotation_id", "rejected_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_quotation_rejections_quotation_id_rejected_at",
        table_name="quotation_rejections",
    )

    op.drop_table("quotation_rejections")
