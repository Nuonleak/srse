"""Category Schemas for API Request/Response."""
from datetime import datetime
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field, ConfigDict
from uuid import UUID


class CategoryBase(BaseModel):
    """Base category schema with common fields."""
    slug: str = Field(..., min_length=1, max_length=50, pattern="^[a-z0-9-]+$")
    name: str = Field(..., min_length=1, max_length=200)
    name_en: str = Field(..., min_length=1, max_length=200)
    badge_text: str = Field(..., min_length=1, max_length=200)
    
    icon: str = Field(..., max_length=50)
    emoji: str = Field(..., max_length=10)
    color: str = Field(..., max_length=20)
    gradient: str = Field(..., max_length=100)
    card_bg: str = Field(..., max_length=200)
    border_color: str = Field(..., max_length=100)
    icon_bg: str = Field(..., max_length=50)
    count_pill: str = Field(..., max_length=50)
    
    stat_subtitle: str = Field(..., max_length=200)
    active_shadow: str = Field(..., max_length=50)
    bg_light: str = Field(..., max_length=100)
    active_class: str = Field(..., max_length=100)
    
    display_order: int = Field(default=0, ge=0)
    is_active: bool = Field(default=True)
    
    extra_data: Dict[str, Any] = Field(default_factory=dict)


class CategoryCreate(CategoryBase):
    """Schema for creating a new category."""
    pass


class CategoryUpdate(BaseModel):
    """Schema for updating a category (all fields optional)."""
    slug: Optional[str] = Field(None, min_length=1, max_length=50, pattern="^[a-z0-9-]+$")
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    name_en: Optional[str] = Field(None, min_length=1, max_length=200)
    badge_text: Optional[str] = Field(None, min_length=1, max_length=200)
    
    icon: Optional[str] = Field(None, max_length=50)
    emoji: Optional[str] = Field(None, max_length=10)
    color: Optional[str] = Field(None, max_length=20)
    gradient: Optional[str] = Field(None, max_length=100)
    card_bg: Optional[str] = Field(None, max_length=200)
    border_color: Optional[str] = Field(None, max_length=100)
    icon_bg: Optional[str] = Field(None, max_length=50)
    count_pill: Optional[str] = Field(None, max_length=50)
    
    stat_subtitle: Optional[str] = Field(None, max_length=200)
    active_shadow: Optional[str] = Field(None, max_length=50)
    bg_light: Optional[str] = Field(None, max_length=100)
    active_class: Optional[str] = Field(None, max_length=100)
    
    display_order: Optional[int] = Field(None, ge=0)
    is_active: Optional[bool] = None
    
    extra_data: Optional[Dict[str, Any]] = None


class CategoryResponse(CategoryBase):
    """Schema for category response with all fields."""
    id: UUID
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)


class CategoryWithCount(CategoryResponse):
    """Category with sign count."""
    sign_count: int = 0
    
    model_config = ConfigDict(from_attributes=True)


class CategoryListResponse(BaseModel):
    """Paginated list of categories."""
    items: List[CategoryWithCount]
    total: int
    
    model_config = ConfigDict(from_attributes=True)