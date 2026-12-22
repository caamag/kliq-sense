"""dados da empresa: descrição e logo

Revision ID: b41c7e2a9d10
Revises: 992deef0f6c9
Create Date: 2026-12-22 18:30:00

"""
from alembic import op
import sqlalchemy as sa


revision = 'b41c7e2a9d10'
down_revision = '992deef0f6c9'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('companies', schema=None) as batch_op:
        batch_op.add_column(sa.Column('description', sa.Text(), nullable=False, server_default=''))
        batch_op.add_column(sa.Column('logo_url', sa.String(length=500), nullable=True))
        batch_op.add_column(sa.Column('logo_data', sa.LargeBinary(), nullable=True))
        batch_op.add_column(sa.Column('logo_mime', sa.String(length=40), nullable=True))
        batch_op.add_column(sa.Column('logo_updated_at', sa.DateTime(timezone=True), nullable=True))


def downgrade():
    with op.batch_alter_table('companies', schema=None) as batch_op:
        batch_op.drop_column('logo_updated_at')
        batch_op.drop_column('logo_mime')
        batch_op.drop_column('logo_data')
        batch_op.drop_column('logo_url')
        batch_op.drop_column('description')
