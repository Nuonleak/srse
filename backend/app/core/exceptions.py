"""Custom Exceptions for CSL Dictionary API."""
from typing import Any, Dict, Optional
from fastapi import HTTPException, status


class CSLException(HTTPException):
    """Base exception for CSL Dictionary API."""
    
    def __init__(
        self,
        detail: str,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_code: Optional[str] = None,
        headers: Optional[Dict[str, str]] = None,
    ):
        super().__init__(status_code=status_code, detail=detail, headers=headers)
        self.error_code = error_code or self.__class__.__name__


class NotFoundError(CSLException):
    """Resource not found."""
    
    def __init__(
        self,
        resource: str = "Resource",
        resource_id: Optional[Any] = None,
        detail: Optional[str] = None,
    ):
        if detail is None:
            if resource_id:
                detail = f"{resource} with id '{resource_id}' not found"
            else:
                detail = f"{resource} not found"
        super().__init__(
            detail=detail,
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="NOT_FOUND",
        )


class ValidationError(CSLException):
    """Validation error."""
    
    def __init__(
        self,
        detail: str,
        field_errors: Optional[Dict[str, list]] = None,
    ):
        super().__init__(
            detail=detail,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            error_code="VALIDATION_ERROR",
        )
        self.field_errors = field_errors


class AuthorizationError(CSLException):
    """Authorization error (403)."""
    
    def __init__(
        self,
        detail: str = "Not authorized to perform this action",
        error_code: str = "FORBIDDEN",
    ):
        super().__init__(
            detail=detail,
            status_code=status.HTTP_403_FORBIDDEN,
            error_code=error_code,
        )


class AuthenticationError(CSLException):
    """Authentication error (401)."""
    
    def __init__(
        self,
        detail: str = "Authentication required",
        error_code: str = "UNAUTHORIZED",
        headers: Optional[Dict[str, str]] = None,
    ):
        default_headers = {"WWW-Authenticate": "Bearer"}
        if headers:
            default_headers.update(headers)
        super().__init__(
            detail=detail,
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code=error_code,
            headers=default_headers,
        )


class ConflictError(CSLException):
    """Resource conflict error (409)."""
    
    def __init__(
        self,
        detail: str,
        error_code: str = "CONFLICT",
    ):
        super().__init__(
            detail=detail,
            status_code=status.HTTP_409_CONFLICT,
            error_code=error_code,
        )


class RateLimitError(CSLException):
    """Rate limit exceeded error (429)."""
    
    def __init__(
        self,
        detail: str = "Rate limit exceeded. Please try again later.",
        retry_after: Optional[int] = None,
    ):
        headers = {}
        if retry_after:
            headers["Retry-After"] = str(retry_after)
        super().__init__(
            detail=detail,
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="RATE_LIMIT_EXCEEDED",
            headers=headers if headers else None,
        )


class ExternalServiceError(CSLException):
    """External service error (502)."""
    
    def __init__(
        self,
        service: str,
        detail: Optional[str] = None,
    ):
        if detail is None:
            detail = f"Error communicating with {service}"
        super().__init__(
            detail=detail,
            status_code=status.HTTP_502_BAD_GATEWAY,
            error_code="EXTERNAL_SERVICE_ERROR",
        )


class DatabaseError(CSLException):
    """Database error (500)."""
    
    def __init__(
        self,
        detail: str = "Database error occurred",
        error_code: str = "DATABASE_ERROR",
    ):
        super().__init__(
            detail=detail,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error_code=error_code,
        )