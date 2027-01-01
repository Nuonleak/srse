"""Categories API Routes."""
from typing import Annotated, List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.config import settings
from app.database import get_db
from app.models.category import Category
from app.models.sign import Sign
from app.schemas.category import (
    CategoryCreate,
    CategoryUpdate,
    CategoryResponse,
    CategoryWithCount,
    CategoryListResponse,
)
router = APIRouter()



@router.get("", response_model=CategoryListResponse, summary="List all categories")
async def list_categories(
    db: Annotated[AsyncSession, Depends(get_db)],
    active_only: bool = Query(True, description="Only return active categories"),
    include_count: bool = Query(True, description="Include sign count per category"),
) -> CategoryListResponse:
    """Get all categories with optional sign counts."""
    query = select(Category)
    
    if active_only:
        query = query.where(Category.is_active == True)
    
    query = query.order_by(Category.display_order, Category.name)
    
    result = await db.execute(query)
    categories = result.scalars().all()
    
    items = []
    for cat in categories:
        cat_dict = CategoryWithCount.model_validate(cat)
        if include_count:
            count_result = await db.execute(
                select(func.count(Sign.id)).where(Sign.category_id == cat.id)
            )
            cat_dict.sign_count = count_result.scalar() or 0
        items.append(cat_dict)
    
    return CategoryListResponse(items=items, total=len(items))

@router.get("/{category_id}", response_model=CategoryWithCount, summary="Get category by ID")
async def get_category(
    category_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    include_count: bool = Query(True, description="Include sign count"),
) -> CategoryWithCount:
    """Get a single category by ID or slug."""
    # Try UUID first, then slug
    try:
        from uuid import UUID
        uuid_id = UUID(category_id)
        query = select(Category).where(Category.id == uuid_id)
    except ValueError:
        query = select(Category).where(Category.slug == category_id)
    
    result = await db.execute(query)
    category = result.scalar_one_or_none()
    
    if not category:
        raise NotFoundError("Category", category_id)
    
    cat_dict = CategoryWithCount.model_validate(category)
    if include_count:
        count_result = await db.execute(
            select(func.count(Sign.id)).where(Sign.category_id == category.id)
        )
        cat_dict.sign_count = count_result.scalar() or 0
    
    return cat_dict


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED, summary="Create new category")
async def create_category(
    category_data: CategoryCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> CategoryResponse:
    """Create a new category."""
    # Check slug uniqueness
    result = await db.execute(select(Category).where(Category.slug == category_data.slug))
    if result.scalar_one_or_none():
        raise ConflictError(f"Category with slug '{category_data.slug}' already exists")

    category = Category(**category_data.model_dump())
    db.add(category)
    await db.commit()
    await db.refresh(category)

    return CategoryResponse.model_validate(category)


@router.patch("/{category_id}", response_model=CategoryResponse, summary="Update category")
async def update_category(
    category_id: str,
    category_data: CategoryUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> CategoryResponse:
    """Update a category."""
    # Try UUID first, then slug
    try:
        from uuid import UUID
        uuid_id = UUID(category_id)
        query = select(Category).where(Category.id == uuid_id)
    except ValueError:
        query = select(Category).where(Category.slug == category_id)
    
    result = await db.execute(query)
    category = result.scalar_one_or_none()
    
    if not category:
        raise NotFoundError("Category", category_id)
    
    # Check slug uniqueness if changing
    if category_data.slug and category_data.slug != category.slug:
        result = await db.execute(
            select(Category).where(Category.slug == category_data.slug)
        )
        if result.scalar_one_or_none():
            raise ConflictError(f"Category with slug '{category_data.slug}' already exists")
    
    update_data = category_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(category, field, value)
    
    await db.commit()
    await db.refresh(category)
    
    return CategoryResponse.model_validate(category)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete category")
async def delete_category(
    category_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    force: bool = Query(False, description="Force delete even if category has signs"),
) -> None:
    """Delete a category."""
    # Try UUID first, then slug
    try:
        from uuid import UUID
        uuid_id = UUID(category_id)
        query = select(Category).where(Category.id == uuid_id)
    except ValueError:
        query = select(Category).where(Category.slug == category_id)
    
    result = await db.execute(query)
    category = result.scalar_one_or_none()
    
    if not category:
        raise NotFoundError("Category", category_id)
    
    # Check if category has signs
    sign_count_result = await db.execute(
        select(func.count(Sign.id)).where(Sign.category_id == category.id)
    )
    sign_count = sign_count_result.scalar() or 0
    
    if sign_count > 0 and not force:
        raise ValidationError(
            f"Category has {sign_count} signs. Use force=true to delete anyway "
            "(signs will be orphaned)"
        )
    
    await db.delete(category)
    await db.commit()


@router.get("/{category_id}/signs", summary="Get signs in a category")
async def get_category_signs(
    category_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    popular_only: bool = Query(False),
    level: str = Query(None),
) -> dict:
    """Get paginated signs for a category."""
    # Try UUID first, then slug
    try:
        from uuid import UUID
        uuid_id = UUID(category_id)
        query = select(Category).where(Category.id == uuid_id)
    except ValueError:
        query = select(Category).where(Category.slug == category_id)
    
    result = await db.execute(query)
    category = result.scalar_one_or_none()
    
    if not category:
        raise NotFoundError("Category", category_id)
    
    # Build signs query
    signs_query = select(Sign).where(Sign.category_id == category.id)
    
    if popular_only:
        signs_query = signs_query.where(Sign.popular == True)
    
    if level:
        signs_query = signs_query.where(Sign.level == level)
    
    signs_query = signs_query.order_by(Sign.popular.desc(), Sign.word_kh)
    
    # Get total count
    count_result = await db.execute(
        select(func.count()).select_from(signs_query.subquery())
    )
    total = count_result.scalar() or 0
    
    # Paginate
    offset = (page - 1) * page_size
    signs_query = signs_query.offset(offset).limit(page_size)
    
    result = await db.execute(signs_query)
    signs = result.scalars().all()
    
    return {
        "category": CategoryResponse.model_validate(category),
        "signs": [sign.__dict__ for sign in signs],  # Simplified for now
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": (total + page_size - 1) // page_size,
        },
    }
    """Create a new category."""
    # Check slug uniqueness
    result = await db.execute(select(Category).where(Category.slug == category_data.slug))
    if result.scalar_one_or_none():
        raise ConflictError(f"Category with slug '{category_data.slug}' already exists")
    
    category = Category(**category_data.model_dump())
    db.add(category)
    await db.commit()
    await db.refresh(category)
    
    return CategoryResponse.model_validate(category)
from app.core.exceptions import NotFoundError, ConflictError, ValidationError

router = APIRouter()