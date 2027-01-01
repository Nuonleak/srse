"""User Model for Authentication and Admin."""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    Index,
    JSON,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.database import Base


class User(Base):
    """Model representing a user (admin, contributor, etc.)."""
    
    __tablename__ = "users"
    
    # Primary Key
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    
    # Authentication Fields
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )
    username: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Profile
    full_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Roles & Permissions
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_superuser: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    role: Mapped[str] = mapped_column(
        String(20),
        default="viewer",
        nullable=False,
    )  # viewer, contributor, editor, admin
    
    # OAuth
    google_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    facebook_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # Preferences
    preferred_language: Mapped[str] = mapped_column(String(10), default="km", nullable=False)
    theme: Mapped[str] = mapped_column(String(20), default="light", nullable=False)
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    
    # Statistics
    contributed_signs: Mapped[int] = mapped_column(default=0, nullable=False)
    edited_signs: Mapped[int] = mapped_column(default=0, nullable=False)
    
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
    last_login: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    
    # Table Indexes
    __table_args__ = (
        Index("ix_users_email_active", "email", "is_active"),
        Index("ix_users_role_active", "role", "is_active"),
    )
    
    def __repr__(self) -> str:
        return f"<User(id={self.id}, email='{self.email}', role='{self.role}')>"
    
    @property
    def is_admin(self) -> bool:
        return self.role in ("admin", "superuser") or self.is_superuser
    
    @property
    def can_edit(self) -> bool:
        return self.role in ("editor", "admin", "superuser") or self.is_superuser
    
    @property
    def can_contribute(self) -> bool:
        return self.role in ("contributor", "editor", "admin", "superuser") or self.is_superuser