"""Sign Language Sign Model."""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    JSON,
    ARRAY,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.database import Base


class Sign(Base):
    """Model representing a Cambodian Sign Language sign."""
    
    __tablename__ = "signs"
    
    # Primary Key
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    
    # Core Fields
    word_kh: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    word_en: Mapped[str] = mapped_column(String(500), nullable=False, index=True)
    phonetic: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Category & Classification
    category_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    consonant: Mapped[Optional[str]] = mapped_column(String(10), nullable=True, index=True)
    level: Mapped[str] = mapped_column(String(100), nullable=False, default="Beginner")
    popular: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    
    # Tags for search
    tags: Mapped[List[str]] = mapped_column(ARRAY(String), default=list, nullable=False)
    
    # Sign Language Details
    handshape: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    movement: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    facial_expression: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Examples
    example_kh: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    example_en: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Related signs (self-referential many-to-many)
    related_sign_ids: Mapped[List[uuid.UUID]] = mapped_column(
        ARRAY(UUID(as_uuid=True)),
        default=list,
        nullable=False,
    )
    
    # Media URLs
    video_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    video_placeholder: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    youtube_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    youtube_id: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    drawing_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    real_image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Animation/Gesture Type
    gesture_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="salute-wave",
    )
    
    # Source tracking
    from_drive: Mapped[bool] = mapped_column(Boolean, default=False)
    from_sheets: Mapped[bool] = mapped_column(Boolean, default=False)
    drive_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # Metadata
    view_count: Mapped[int] = mapped_column(default=0, nullable=False)
    favorite_count: Mapped[int] = mapped_column(default=0, nullable=False)
    
    # Custom fields (flexible JSON)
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
    category: Mapped["Category"] = relationship(
        "Category",
        back_populates="signs",
        lazy="selectin",
    )
    
    # Table Indexes for performance
    __table_args__ = (
        Index("ix_signs_word_kh_trgm", "word_kh", postgresql_using="gin"),
        Index("ix_signs_word_en_trgm", "word_en", postgresql_using="gin"),
        Index("ix_signs_category_popular", "category_id", "popular"),
        Index("ix_signs_consonant_category", "consonant", "category_id"),
        Index("ix_signs_created_at", "created_at"),
        Index("ix_signs_gesture_type", "gesture_type"),
    )
    
    def __repr__(self) -> str:
        return f"<Sign(id={self.id}, word_kh='{self.word_kh}', word_en='{self.word_en}')>"