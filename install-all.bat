@echo off
title CSL Dictionary - Complete Installer
color 0A

echo.
echo ============================================================
echo   CSL DICTIONARY - COMPLETE AUTOMATED INSTALLER
echo ============================================================
echo.

REM Check Admin
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Must run as Administrator!
    echo Right-click this file -> "Run as administrator"
    pause
    exit /b 1
)

set PG_PASSWORD=csl2024secure
set PG_VERSION=16
set PYTHON_VERSION=3.12

echo Config: PostgreSQL pwd=%PG_PASSWORD%, Python=%PYTHON_VERSION%
echo.

REM ============================================================
REM 1. INSTALL CHOCOLATEY
REM ============================================================
echo [1/8] Checking Chocolatey...
choco --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Installing Chocolatey...
    powershell -Command "Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))"
    setx PATH "%PATH%;%ChocolateyInstall%\bin" /M
    refreshenv
)
echo Chocolatey: OK

REM ============================================================
REM 2. CHECK/INSTALL PYTHON
REM ============================================================
echo [2/8] Checking Python...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Installing Python %PYTHON_VERSION%...
    choco install python --version=%PYTHON_VERSION% -y --no-progress
    refreshenv
) else (
    echo Python already installed:
    python --version
)
echo Python: OK

REM ============================================================
REM 3. CHECK/INSTALL POSTGRESQL
REM ============================================================
echo [3/8] Checking PostgreSQL...
psql --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Installing PostgreSQL %PG_VERSION%...
    choco install postgresql --version=%PG_VERSION% -y --no-progress --params "/Password:%PG_PASSWORD% /Port:5432"
    refreshenv
    set PG_BIN=C:\Program Files\PostgreSQL\%PG_VERSION%\bin
    if exist "%PG_BIN%" set PATH=%PATH%;%PG_BIN%
    echo Waiting for PostgreSQL...
    timeout /t 15 /nobreak >nul
) else (
    echo PostgreSQL already installed:
    psql --version
    set PG_BIN=C:\Program Files\PostgreSQL\%PG_VERSION%\bin
    if exist "%PG_BIN%" set PATH=%PATH%;%PG_BIN%
)
echo PostgreSQL: OK

REM ============================================================
REM 4. CHECK/INSTALL NODE.JS
REM ============================================================
echo [4/8] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Installing Node.js LTS...
    choco install nodejs-lts -y --no-progress
    refreshenv
) else (
    echo Node.js already installed:
    node --version
)
echo Node.js: OK

REM ============================================================
REM 5. CREATE DATABASE
REM ============================================================
echo [5/8] Creating database 'csl_dictionary'...
psql -U postgres -c "CREATE DATABASE csl_dictionary;" 2>nul
if %errorlevel% neq 0 (echo Database may already exist) else (echo Database created)
psql -U postgres -d csl_dictionary -c "SELECT 'OK';" >nul
echo Database: OK

REM ============================================================
REM 6. PYTHON ENV & DEPENDENCIES
REM ============================================================
echo [6/8] Setting up Python environment...
if not exist "backend\venv" python -m venv backend\venv
call backend\venv\Scripts\pip install --upgrade pip -q
call backend\venv\Scripts\pip install -r backend\requirements.txt -q
echo Dependencies: OK

REM ============================================================
REM 7. CONFIGURE .env
REM ============================================================
echo [7/8] Configuring backend\.env...
if not exist "backend\.env" copy backend\.env.example backend\.env >nul

REM Generate secure secret key
for /f %%a in ('backend\venv\Scripts\python -c "import secrets; print(secrets.token_hex(32))"') do set SECRET_KEY=%%a

powershell -Command "
    $content = Get-Content backend\.env -Raw
    $content = $content -replace 'DATABASE_URL=.*', 'DATABASE_URL=postgresql+asyncpg://postgres:%PG_PASSWORD%@localhost:5432/csl_dictionary'
    $content = $content -replace 'SECRET_KEY=.*', 'SECRET_KEY=$env:SECRET_KEY'
    Set-Content backend\.env -Value $content
"
echo Configuration: OK

REM ============================================================
REM 8. MIGRATIONS & DATA
REM ============================================================
echo [8/8] Running migrations & importing data...
cd backend
call venv\Scripts\python -m alembic upgrade head
call venv\Scripts\python scripts\migrate_data.py
cd ..

REM Create admin user
cd backend
call venv\Scripts\python -c "
import asyncio, uuid, sys
sys.path.insert(0, '.')
from app.database import async_session_maker
from app.models.user import User
from app.core.security import get_password_hash
from sqlalchemy import select

async def create():
    async with async_session_maker() as db:
        result = await db.execute(select(User).where(User.email == 'admin@csl-dictionary.org'))
        if result.scalar_one_or_none(): return
        admin = User(id=uuid.uuid4(), email='admin@csl-dictionary.org', username='admin',
            hashed_password=get_password_hash('admin123456'), full_name='CSL Admin',
            role='admin', is_superuser=True, is_verified=True, is_active=True)
        db.add(admin); await db.commit(); print('Admin created!')
asyncio.run(create())
"
cd ..

echo.
echo ============================================================
echo   INSTALLATION COMPLETE!
echo ============================================================
echo.
echo Credentials:
echo   PostgreSQL: postgres / %PG_PASSWORD%
echo   Admin:      admin@csl-dictionary.org / admin123456
echo.
echo To start: Double-click start.bat
echo Access:
echo   Frontend:  http://localhost:3000
echo   API Docs:  http://localhost:8000/docs
echo.

set /p START_NOW="Start now? (Y/n) "
if /i "%START_NOW%"=="Y" call start.bat
pause