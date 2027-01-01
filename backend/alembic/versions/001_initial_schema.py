"""Initial schema migration.

Revision ID: 001
Revises: 
Create Date: 2024-01-01 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create categories table
    op.create_table(
        'categories',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('slug', sa.String(50), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('name_en', sa.String(200), nullable=False),
        sa.Column('badge_text', sa.String(200), nullable=False),
        sa.Column('icon', sa.String(50), nullable=False),
        sa.Column('emoji', sa.String(10), nullable=False),
        sa.Column('color', sa.String(20), nullable=False),
        sa.Column('gradient', sa.String(100), nullable=False),
        sa.Column('card_bg', sa.String(200), nullable=False),
        sa.Column('border_color', sa.String(100), nullable=False),
        sa.Column('icon_bg', sa.String(50), nullable=False),
        sa.Column('count_pill', sa.String(50), nullable=False),
        sa.Column('stat_subtitle', sa.String(200), nullable=False),
        sa.Column('active_shadow', sa.String(50), nullable=False),
        sa.Column('bg_light', sa.String(100), nullable=False),
        sa.Column('active_class', sa.String(100), nullable=False),
        sa.Column('display_order', sa.Integer(), nullable=False, default=0),
        sa.Column('is_active', sa.Boolean(), nullable=False, default=True),
        sa.Column('extra_data', postgresql.JSONB(), nullable=False, default={}),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )
    

    # Create signs table
    op.create_table(
        'signs',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('word_kh', sa.String(500), nullable=False),
        sa.Column('word_en', sa.String(500), nullable=False),
        sa.Column('phonetic', sa.String(500), nullable=True),
        sa.Column('category_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('consonant', sa.String(10), nullable=True),
        sa.Column('level', sa.String(100), nullable=False, default='Beginner'),
        sa.Column('popular', sa.Boolean(), nullable=False, default=False),
        sa.Column('tags', postgresql.ARRAY(sa.String()), nullable=False, default=[]),
        sa.Column('handshape', sa.Text(), nullable=True),
        sa.Column('location', sa.Text(), nullable=True),
        sa.Column('movement', sa.Text(), nullable=True),
        sa.Column('facial_expression', sa.Text(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('example_kh', sa.Text(), nullable=True),
        sa.Column('example_en', sa.Text(), nullable=True),
        sa.Column('related_sign_ids', postgresql.ARRAY(postgresql.UUID(as_uuid=True)), nullable=False, default=[]),
        sa.Column('video_url', sa.Text(), nullable=True),
        sa.Column('video_placeholder', sa.Text(), nullable=True),
        sa.Column('youtube_url', sa.Text(), nullable=True),
        sa.Column('youtube_id', sa.String(20), nullable=True),
        sa.Column('drawing_url', sa.Text(), nullable=True),
        sa.Column('real_image_url', sa.Text(), nullable=True),
        sa.Column('gesture_type', sa.String(50), nullable=False, default='salute-wave'),
        sa.Column('from_drive', sa.Boolean(), nullable=False, default=False),
        sa.Column('from_sheets', sa.Boolean(), nullable=False, default=False),
        sa.Column('drive_id', sa.String(100), nullable=True),
        sa.Column('extra_data', postgresql.JSONB(), nullable=False, default={}),
        sa.Column('view_count', sa.Integer(), nullable=False, default=0),
        sa.Column('favorite_count', sa.Integer(), nullable=False, default=0),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['category_id'], ['categories.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
    )
    
    # Create indexes for signs
    op.create_index('ix_signs_word_kh', 'signs', ['word_kh'])

    # Create users table
    op.create_table(
        'users',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('username', sa.String(50), nullable=False),
        sa.Column('hashed_password', sa.String(255), nullable=False),
        sa.Column('full_name', sa.String(200), nullable=True),
        sa.Column('avatar_url', sa.String(500), nullable=True),
        sa.Column('bio', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, default=True),
        sa.Column('is_superuser', sa.Boolean(), nullable=False, default=False),
        sa.Column('is_verified', sa.Boolean(), nullable=False, default=False),
        sa.Column('role', sa.String(20), nullable=False, default='viewer'),
        sa.Column('google_id', sa.String(100), nullable=True),
        sa.Column('facebook_id', sa.String(100), nullable=True),
        sa.Column('preferred_language', sa.String(10), nullable=False, default='km'),
        sa.Column('theme', sa.String(20), nullable=False, default='light'),
        sa.Column('notifications_enabled', sa.Boolean(), nullable=False, default=True),
        sa.Column('contributed_signs', sa.Integer(), nullable=False, default=0),
        sa.Column('edited_signs', sa.Integer(), nullable=False, default=0),
        sa.Column('extra_data', postgresql.JSONB(), nullable=False, default={}),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('last_login', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
        sa.UniqueConstraint('username'),
    )
    
    # Create indexes for users
    op.create_index('ix_users_email_active', 'users', ['email', 'is_active'])
    op.create_index('ix_users_username', 'users', ['username'])
    op.create_index('ix_users_google_id', 'users', ['google_id'])
    op.create_index('ix_users_role_active', 'users', ['role', 'is_active'])


def downgrade() -> None:
    # Drop tables in reverse order
    op.drop_table('users')
    op.drop_table('signs')
    op.drop_table('categories')
    op.create_index('ix_signs_word_en', 'signs', ['word_en'])
    op.create_index('ix_signs_category_id', 'signs', ['category_id'])
    op.create_index('ix_signs_consonant', 'signs', ['consonant'])
    op.create_index('ix_signs_popular', 'signs', ['popular'])
    op.create_index('ix_signs_category_popular', 'signs', ['category_id', 'popular'])
    op.create_index('ix_signs_consonant_category', 'signs', ['consonant', 'category_id'])
    op.create_index('ix_signs_created_at', 'signs', ['created_at'])
    op.create_index('ix_signs_gesture_type', 'signs', ['gesture_type'])
    
    # Create GIN index for full-text search on tags array
    op.execute('CREATE INDEX ix_signs_tags_gin ON signs USING GIN (tags)')
    # Create indexes for categories
    op.create_index('ix_categories_slug_active', 'categories', ['slug', 'is_active'])
    op.create_index('ix_categories_display_order', 'categories', ['display_order'])