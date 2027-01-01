@echo off
title Installing CSL Dictionary Dependencies
echo.
echo ============================================================
echo   Installing Python Dependencies
echo ============================================================
echo.

echo Installing core packages...
pip install fastapi==0.109.0 uvicorn[standard]==0.27.0 sqlalchemy[asyncio]==2.0.25 asyncpg==0.29.0 pydantic==2.5.3 pydantic-settings==2.1.0 python-jose[cryptography]==3.3.0 passlib[bcrypt]==1.7.4 python-multipart==0.0.6 python-dotenv==1.0.0 alembic==1.13.1 httpx==0.26.0

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Installation failed!
    pause
    exit /b 1
)

echo.
echo Verifying installations...
python -c "import fastapi, uvicorn, sqlalchemy, asyncpg, pydantic, pydantic_settings, jose, passlib, multipart, dotenv, alembic, httpx; print('All packages verified!')"

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Verification failed!
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   ALL DEPENDENCIES INSTALLED SUCCESSFULLY!
echo ============================================================
echo.
pause