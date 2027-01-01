"""API v1 Package."""
from app.api.v1 import categories, search, auth

api_router = auth.router
api_router.include_router(categories.router, prefix="/categories", tags=["Categories"])
api_router.include_router(search.router, prefix="/search", tags=["Search"])

__all__ = ["api_router"]