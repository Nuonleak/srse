"""Sign Schemas for API Request/Response."""
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, HttpUrl, ConfigDict
from uuid import UUID


class SignBase(BaseModel):
    """Base sign schema with common fields."""
    word_kh: str = Field(..., min_length=1, max_length=500, description="Khmer word")
    word_en: str = Field(..., min_length=1, max_length=500, description="English translation")
    phonetic: Optional[str] = Field(None, max_length=500, description="Phonetic pronunciation")
    
    category_id: UUID = Field(..., description="Category UUID")
    consonant: Optional[str] = Field(None, max_length=10, description="Khmer consonant")
    level: str = Field(default="Beginner", max_length=100, description="Difficulty level")
    popular: bool = Field(default=False, description="Popular sign flag")
    
    tags: List[str] = Field(default_factory=list, description="Search tags")
    
    handshape: Optional[str] = Field(None, description="Handshape description")
    location: Optional[str] = Field(None, description="Sign location")
    movement: Optional[str] = Field(None, description="Movement description")
    facial_expression: Optional[str] = Field(None, description="Facial expression")
    description: Optional[str] = Field(None, description="Detailed description")
    
    example_kh: Optional[str] = Field(None, description="Khmer example sentence")
    example_en: Optional[str] = Field(None, description="English example sentence")
    
    related_sign_ids: List[UUID] = Field(default_factory=list, description="Related sign IDs")
    
    video_url: Optional[HttpUrl] = Field(None, description="Video URL")
    video_placeholder: Optional[HttpUrl] = Field(None, description="Video placeholder/thumnail URL")
    youtube_url: Optional[HttpUrl] = Field(None, description="YouTube URL")
    youtube_id: Optional[str] = Field(None, max_length=20, description="YouTube video ID")
    drawing_url: Optional[HttpUrl] = Field(None, description="Drawing/illustration URL")
    real_image_url: Optional[HttpUrl] = Field(None, description="Real photo URL")
    
    gesture_type: str = Field(default="salute-wave", max_length=50, description="Animation gesture type")
    
    from_drive: bool = Field(default=False, description="From Google Drive")
    from_sheets: bool = Field(default=False, description="From Google Sheets")
    drive_id: Optional[str] = Field(None, max_length=100, description="Google Drive file ID")
    
    extra_data: Dict[str, Any] = Field(default_factory=dict, description="Extra flexible data")


class SignCreate(SignBase):
    """Schema for creating a new sign."""
    pass


class SignUpdate(BaseModel):
    """Schema for updating a sign (all fields optional)."""
    word_kh: Optional[str] = Field(None, min_length=1, max_length=500)
    word_en: Optional[str] = Field(None, min_length=1, max_length=500)
    phonetic: Optional[str] = Field(None, max_length=500)
    
    category_id: Optional[UUID] = None
    consonant: Optional[str] = Field(None, max_length=10)
    level: Optional[str] = Field(None, max_length=100)
    popular: Optional[bool] = None
    
    tags: Optional[List[str]] = None
    
    handshape: Optional[str] = None
    location: Optional[str] = None
    movement: Optional[str] = None
    facial_expression: Optional[str] = None
    description: Optional[str] = None
    
    example_kh: Optional[str] = None
    example_en: Optional[str] = None
    
    related_sign_ids: Optional[List[UUID]] = None
    
    video_url: Optional[HttpUrl] = None
    video_placeholder: Optional[HttpUrl] = None
    youtube_url: Optional[HttpUrl] = None
    youtube_id: Optional[str] = Field(None, max_length=20)
    drawing_url: Optional[HttpUrl] = None
    real_image_url: Optional[HttpUrl] = None
    
    gesture_type: Optional[str] = Field(None, max_length=50)
    
    from_drive: Optional[bool] = None
    from_sheets: Optional[bool] = None
    drive_id: Optional[str] = Field(None, max_length=100)
    
    extra_data: Optional[Dict[str, Any]] = None


class SignResponse(SignBase):
    """Schema for sign response with all fields including metadata."""
    id: UUID
    view_count: int
    favorite_count: int
    created_at: datetime
    updated_at: datetime
    
    # Computed fields
    category_slug: Optional[str] = None
    category_name: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


class SignListResponse(BaseModel):
    """Paginated list of signs."""
    items: List[SignResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    
    model_config = ConfigDict(from_attributes=True)


class SignSearchResult(BaseModel):
    """Lightweight sign result for search autocomplete."""
    id: UUID
    word_kh: str
    word_en: str
    phonetic: Optional[str] = None
    category_slug: str
    category_name: str
    popular: bool
    gesture_type: str
    drawing_url: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


class SignBulkCreate(BaseModel):
    """Schema for bulk creating signs."""
    signs: List[SignCreate] = Field(..., min_length=1, max_length=100)
    
    
class SignBulkUpdate(BaseModel):
    """Schema for bulk updating signs."""
    updates: List[Dict[str, Any]] = Field(..., min_length=1, max_length=100)
    # Each dict should contain 'id' and fields to update


class SignImportRequest(BaseModel):
    """Schema for importing signs from Google Sheets."""
    spreadsheet_id: str = Field(..., description="Google Sheets spreadsheet ID")
    sheet_name: Optional[str] = Field(None, description="Specific sheet name")
    clear_existing: bool = Field(default=False, description="Clear existing data before import")