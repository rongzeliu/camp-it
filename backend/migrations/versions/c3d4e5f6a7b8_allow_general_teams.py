"""allow general unassigned teams

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-12-12 19:50:00.000000

"""
from typing import Sequence, Union
from alembic import op

revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, Sequence[str], None] = "b2c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE team DROP CONSTRAINT IF EXISTS team_assignment_ok")
    op.execute(
        "ALTER TABLE team ADD CONSTRAINT team_assignment_ok CHECK (num_nonnulls(class_id, station_id) <= 1)"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE team DROP CONSTRAINT IF EXISTS team_assignment_ok")
    op.execute(
        "ALTER TABLE team ADD CONSTRAINT team_assignment_ok CHECK (num_nonnulls(class_id, station_id) = 1)"
    )
