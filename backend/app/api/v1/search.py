"""Search API Routes."""
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.sign import Sign
from app.models.category import Category
from app.schemas.sign import SignSearchResult, SignListResponse, SignResponse
from app.config import settings

router = APIRouter()

@router.get("", response_model=SignListResponse, summary="Search signs")
async def search_signs(
    db: Annotated[AsyncSession, Depends(get_db)],
    q: str = Query("", description="Search query", min_length=1),
    category: Optional[str] = Query(None, description="Filter by category slug"),
    consonant: Optional[str] = Query(None, description="Filter by Khmer consonant"),
    level: Optional[str] = Query(None, description="Filter by difficulty level"),
    popular_only: bool = Query(False, description="Only popular signs"),
    favorites_only: bool = Query(False, description="Only favorited signs (requires auth)"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Results per page"),
    sort_by: str = Query("relevance", description="Sort: relevance, popular, newest, alphabetical"),
) -> SignListResponse:
    """
    Search signs with multiple filters.
    
    - **q**: Search query (matches Khmer, English, phonetic)
    - **category**: Filter by category slug
    - **consonant**: Filter by Khmer consonant
    - **level**: Filter by difficulty level
    - **popular_only**: Only show popular signs
    - **sort_by**: relevance | popular | newest | alphabetical
    """
    # Build base query
    query = select(Sign).options(selectinload(Sign.category))
    
    # Text search
    if q:
        search_term = f"%{q.lower()}%"
        query = query.where(
            or_(
                Sign.word_kh.ilike(search_term),
                Sign.word_en.ilike(search_term),
                Sign.phonetic.ilike(search_term),
                # Search in tags array
                Sign.tags.op("@>")([q.lower()]),
            )
        )
    
    # Category filter
    if category:
        # Join with category table
        query = query.join(Category).where(Category.slug == category)
    
    # Consonant filter
    if consonant:
        query = query.where(Sign.consonant == consonant)
    
    # Level filter
    if level:
        query = query.where(Sign.level == level)
    
    # Popular filter
    if popular_only:
        query = query.where(Sign.popular == True)
    
    # Sorting
    if sort_by == "popular":
        query = query.order_by(Sign.popular.desc(), Sign.view_count.desc(), Sign.word_kh)
    elif sort_by == "newest":
        query = query.order_by(Sign.created_at.desc())
    elif sort_by == "alphabetical":
        query = query.order_by(Sign.word_kh)
    else:  # relevance (default)
        if q:
            query = query.order_by(
                Sign.popular.desc(),
                Sign.view_count.desc(),
                Sign.word_kh,
            )
        else:
            query = query.order_by(Sign.popular.desc(), Sign.word_kh)
    
    # Get total count
    count_query = select(func.count()).select_from(query.subquery())
    count_result = await db.execute(count_query)
    total = count_result.scalar() or 0
    
    # Paginate
    offset = (page - 1) * page_size
    query = query.offset(offset).limit(page_size)
    
    result = await db.execute(query)
    signs = result.scalars().all()

@router.get("/autocomplete", response_model=List[SignSearchResult], summary="Search autocomplete")
async def autocomplete(
    db: Annotated[AsyncSession, Depends(get_db)],
    q: str = Query(..., description="Search query", min_length=1),
    limit: int = Query(10, ge=1, le=50, description="Max results"),
    category: Optional[str] = Query(None, description="Filter by category slug"),
) -> List[SignSearchResult]:
    """
    Get autocomplete suggestions for search.
    
    Returns lightweight sign objects for dropdown suggestions.
    """
    query = select(Sign).options(selectinload(Sign.category)).limit(limit)
    
    search_term = f"%{q.lower()}%"
    query = query.where(
        or_(
            Sign.word_kh.ilike(search_term),
            Sign.word_en.ilike(search_term),
            Sign.phonetic.ilike(search_term),
        )
    )
    
    if category:
        query = query.join(Category).where(Category.slug == category)
    
    query = query.order_by(Sign.popular.desc(), Sign.word_kh)
    
    result = await db.execute(query)
    signs = result.scalars().all()
    
    return [
        SignSearchResult(
            id=sign.id,
            word_kh=sign.word_kh,
            word_en=sign.word_en,
            phonetic=sign.phonetic,
            category_slug=sign.category.slug if sign.category else "",
            category_name=sign.category.name if sign.category else "",
            popular=sign.popular,
            gesture_type=sign.gesture_type,
            drawing_url=sign.drawing_url,
        )
        for sign in signs
    ]


@router.get("/popular", response_model=List[SignSearchResult], summary="Get popular signs")
async def get_popular_signs(
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(20, ge=1, le=100, description="Max results"),
    category: Optional[str] = Query(None, description="Filter by category slug"),
) -> List[SignSearchResult]:
    """Get most popular signs."""
    query = select(Sign).options(selectinload(Sign.category)).where(
        Sign.popular == True
    ).order_by(Sign.view_count.desc()).limit(limit)
    
    if category:
        query = query.join(Category).where(Category.slug == category)
    
    result = await db.execute(query)
    signs = result.scalars().all()
    
    return [
        SignSearchResult(
            id=sign.id,
            word_kh=sign.word_kh,
            word_en=sign.word_en,
            phonetic=sign.phonetic,
            category_slug=sign.category.slug if sign.category else "",
            category_name=sign.category.name if sign.category else "",
            popular=sign.popular,
            gesture_type=sign.gesture_type,
            drawing_url=sign.drawing_url,
        )
        for sign in signs
    ]


@router.get("/random", response_model=SignSearchResult, summary="Get random sign")
async def get_random_sign(
    db: Annotated[AsyncSession, Depends(get_db)],
    category: Optional[str] = Query(None, description="Filter by category slug"),
) -> SignSearchResult:
    """Get a random sign for 'sign of the day' feature."""
    query = select(Sign).options(selectinload(Sign.category))
    
    if category:
        query = query.join(Category).where(Category.slug == category)
    
    # Use TABLESAMPLE for efficient random sampling (PostgreSQL)
    query = query.order_by(func.random()).limit(1)
    
    result = await db.execute(query)
    sign = result.scalar_one_or_none()
    
    if not sign:
        from app.core.exceptions import NotFoundError
        raise NotFoundError("Sign")
    
    return SignSearchResult(
        id=sign.id,
        word_kh=sign.word_kh,
        word_en=sign.word_en,
        phonetic=sign.phonetic,
        category_slug=sign.category.slug if sign.category else "",
        category_name=sign.category.name if sign.category else "",
        popular=sign.popular,
        gesture_type=sign.gesture_type,
        drawing_url=sign.drawing_url,
    )


@router.get("/stats", summary="Get search statistics")
async def get_search_stats(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict:
    """Get overall statistics for the dictionary."""
    # Total signs
    total_signs = await db.execute(select(func.count(Sign.id)))
    total = total_signs.scalar() or 0
    
    # By category
    category_stats = await db.execute(
        select(Category.slug, Category.name, func.count(Sign.id))
        .outerjoin(Sign, Sign.category_id == Category.id)
        .group_by(Category.id, Category.slug, Category.name)
        .order_by(func.count(Sign.id).desc())
    )
    
    # Popular count
    popular_count = await db.execute(
        select(func.count(Sign.id)).where(Sign.popular == True)
    )
    
    # By level
    level_stats = await db.execute(
        select(Sign.level, func.count(Sign.id))
        .group_by(Sign.level)
        .order_by(func.count(Sign.id).desc())
    )
    
    return {
        "total_signs": total,
        "popular_signs": popular_count.scalar() or 0,
        "categories": [
            {"slug": row[0], "name": row[1], "count": row[2]}
            for row in category_stats.all()
        ],
        "levels": [
            {"level": row[0], "count": row[1]}
            for row in level_stats.all()
        ],
    }
    
    # Convert to response format
    items = []
    for sign in signs:
        items.append(SignResponse(
            id=sign.id,
            word_kh=sign.word_kh,
            word_en=sign.word_en,
            phonetic=sign.phonetic,
            category_id=sign.category_id,
            consonant=sign.consonant,
            level=sign.level,
            popular=sign.popular,
            tags=sign.tags,
            handshape=sign.handshape,
            location=sign.location,
            movement=sign.movement,
            facial_expression=sign.facial_expression,
            description=sign.description,
            example_kh=sign.example_kh,
            example_en=sign.example_en,
            related_sign_ids=sign.related_sign_ids,
            video_url=sign.video_url,
            video_placeholder=sign.video_placeholder,
            youtube_url=sign.youtube_url,
            youtube_id=sign.youtube_id,
            drawing_url=sign.drawing_url,
            real_image_url=sign.real_image_url,
            gesture_type=sign.gesture_type,
            from_drive=sign.from_drive,
            from_sheets=sign.from_sheets,
            drive_id=sign.drive_id,
            extra_data=sign.extra_data,
            view_count=sign.view_count,
            favorite_count=sign.favorite_count,
            created_at=sign.created_at,
            updated_at=sign.updated_at,
            category_slug=sign.category.slug if sign.category else None,
            category_name=sign.category.name if sign.category else None,
        ))
    
    return SignListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )