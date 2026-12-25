"""store columns and rows"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for name in ("columns", "rows"):
        op.add_column("datasets", sa.Column(name, JSONB(), nullable=False, server_default="[]"))
    op.add_column("datasets", sa.Column("duplicate_rows", sa.Integer(), nullable=False, server_default="0"))


def downgrade() -> None:
    for name in ("duplicate_rows", "rows", "columns"):
        op.drop_column("datasets", name)
