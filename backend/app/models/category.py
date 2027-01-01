"""Category Model for Sign Language Categories."""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String,
    Text,
    Integer,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    JSON,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.database import Base


class Category(Base):
    """Model representing a sign language category."""
    
    __tablename__ = "categories"
    
    # Primary Key
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    
    # Core Fields
    slug: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    name_en: Mapped[str] = mapped_column(String(200), nullable=False)
    badge_text: Mapped[str] = mapped_column(String(200), nullable=False)
    
    # Visual Configuration
    icon: Mapped[str] = mapped_column(String(50), nullable=False)
    emoji: Mapped[str] = mapped_column(String(10), nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False)
    gradient: Mapped[str] = mapped_column(String(100), nullable=False)
    card_bg: Mapped[str] = mapped_column(String(200), nullable=False)
    border_color: Mapped[str] = mapped_column(String(100), nullable=False)
    icon_bg: Mapped[str] = mapped_column(String(50), nullable=False)
    count_pill: Mapped[str] = mapped_column(String(50), nullable=False)
    
    # Metadata
    stat_subtitle: Mapped[str] = mapped_column(String(200), nullable=False)
    active_shadow: Mapped[str] = mapped_column(String(50), nullable=False)
    bg_light: Mapped[str] = mapped_column(String(100), nullable=False)
    active_class: Mapped[str] = mapped_column(String(100), nullable=False)
    
    # Display Order
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    
    # Custom fields
    extra_data: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    
    # Relationships
    signs: Mapped[List["Sign"]] = relationship(
        "Sign",
        back_populates="category",
        lazy="dynamic",
    )
    
    # Table Indexes
    __table_args__ = (
        Index("ix_categories_slug_active", "slug", "is_active"),
        Index("ix_categories_display_order", "display_order"),
    )
    
    def __repr__(self) -> str:
        return f"<Category(id={self.id}, slug='{self.slug}', name='{self.name}')>"
    
    @property
    def sign_count(self) -> int:
        """Get count of signs in this category."""
        return self.signs.count()