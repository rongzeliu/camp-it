"""add calendar active hours and camp include_weekends

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-12-12 20:18:00.000000

"""
from typing import Sequence, Union
from alembic import op

revision: str = "d4e5f6a7b8c9"
down_revision: Union[str, Sequence[str], None] = "c3d4e5f6a7b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE camp ADD COLUMN IF NOT EXISTS include_weekends boolean NOT NULL DEFAULT true"
    )
    op.execute(
        "ALTER TABLE calendar ADD COLUMN IF NOT EXISTS day_start_time text NOT NULL DEFAULT '08:30'"
    )
    op.execute(
        "ALTER TABLE calendar ADD COLUMN IF NOT EXISTS day_end_time text NOT NULL DEFAULT '16:30'"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE calendar DROP COLUMN IF EXISTS day_end_time")
    op.execute("ALTER TABLE calendar DROP COLUMN IF EXISTS day_start_time")
    op.execute("ALTER TABLE camp DROP COLUMN IF EXISTS include_weekends")
