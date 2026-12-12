"""add google drive folder and oauth tokens

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-11 21:11:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, Sequence[str], None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("camp", sa.Column("drive_folder_id", sa.Text(), nullable=True))
    op.add_column("account", sa.Column("google_access_token", sa.Text(), nullable=True))
    op.add_column("account", sa.Column("google_refresh_token", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("account", "google_refresh_token")
    op.drop_column("account", "google_access_token")
    op.drop_column("camp", "drive_folder_id")
