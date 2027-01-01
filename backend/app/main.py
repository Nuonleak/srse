"""Cambodian Sign Language Dictionary API - Main Application Entry Point."""
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.openapi.docs import get_swagger_ui_html, get_redoc_html
from fastapi.openapi.utils import get_openapi

from app.config import settings
from app.database import init_db, close_db, engine
from app.api.v1 import api_router
from app.core.exceptions import CSLException


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    # Startup
    print(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}...")
    await init_db()
    print("Database initialized")
    
    yield
    
    # Shutdown
    print("Shutting down...")
    await close_db()
    print("Database connections closed")


def create_app() -> FastAPI:
    """Create and configure FastAPI application."""
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="""
        **Cambodian Sign Language (CSL) Dictionary API**
        
        A comprehensive REST API for the Cambodian Sign Language Dictionary.
        Provides endpoints for searching, browsing, and managing sign language data.
        
        ## Features
        
        * **Search & Discovery** - Full-text search with autocomplete, filters, and pagination
        * **Categories** - 10+ organized categories (Daily, Math, Science, Geography, etc.)
        * **Rich Media** - Videos, drawings, and photos for each sign
        * **Authentication** - JWT-based auth with roles (viewer, contributor, editor, admin)
        * **Google Sheets Sync** - Automated sync from Google Sheets backend
        * **Rate Limiting** - Configurable rate limits per endpoint
        
        ## Authentication
        
        Most endpoints are public. Write operations require authentication with appropriate roles.
        Use the `/auth/login` endpoint to obtain access tokens.
        
        ## Rate Limits
        
        Default: 100 requests per minute per IP. Authenticated users get higher limits.
        """,
        docs_url=None,  # Custom docs endpoints
        redoc_url=None,
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
        lifespan=lifespan,
    )
    
    # CORS Middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Exception handler for custom exceptions
    @app.exception_handler(CSLException)
    async def csl_exception_handler(request: Request, exc: CSLException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.detail,
                "error_code": exc.error_code,
            },
            headers=exc.headers,
        )
    
    # Global exception handler
    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        if settings.DEBUG:
            import traceback
            traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "detail": "Internal server error" if not settings.DEBUG else str(exc),
                "error_code": "INTERNAL_ERROR",
            },
        )
    
    # Include API router
    app.include_router(api_router, prefix=settings.API_V1_STR)
    
    # Health check endpoint
    @app.get("/health", tags=["Health"])
    async def health_check():
        """Health check endpoint for load balancers."""
        return {
            "status": "healthy",
            "app": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.ENVIRONMENT,
        }
    
    # Custom Swagger UI
    @app.get("/docs", include_in_schema=False)
    async def custom_swagger_ui_html():
        return get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{settings.APP_NAME} - API Documentation",
            swagger_js_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js",
            swagger_css_url="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css",
            swagger_favicon_url="https://fastapi.tiangolo.com/img/favicon.png",
        )
    
    @app.get("/redoc", include_in_schema=False)
    async def redoc_html():
        return get_redoc_html(
            openapi_url=app.openapi_url,
            title=f"{settings.APP_NAME} - API Documentation",
            redoc_js_url="https://cdn.jsdelivr.net/npm/redoc@next/bundles/redoc.standalone.js",
        )
    
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        workers=settings.WORKERS if not settings.DEBUG else 1,
    )