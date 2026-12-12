"""add task table

Revision ID: a1b2c3d4e5f6
Revises: 729ee07fa7c8
Create Date: 2026-12-11 20:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "729ee07fa7c8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "task",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "camp_id",
            sa.BigInteger(),
            sa.ForeignKey("camp.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), nullable=False, server_default="todo"),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column(
            "assignee_leader_id",
            sa.BigInteger(),
            sa.ForeignKey("leader.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "time_block_id",
            sa.BigInteger(),
            sa.ForeignKey("time_block.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_table("task")
