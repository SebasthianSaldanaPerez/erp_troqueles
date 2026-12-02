"""add quotation cancellation records

Revision ID: 89aa37599c11
Revises: 9a5700bd14de
Create Date: 2026-12-01 19:06:40.763241

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '89aa37599c11'
down_revision: Union[str, Sequence[str], None] = '9a5700bd14de'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
