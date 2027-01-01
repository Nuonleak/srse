@echo off
title CSL Dictionary - One Click Start
color 0A

echo.
echo ============================================================
echo   CAMBODIAN SIGN LANGUAGE (CSL) DICTIONARY
echo ============================================================
echo.

if not exist "backend\app\main.py" (
    echo ERROR: Run this file from d:\KSL\ folder!
    pause
    exit /b 1
)

echo [1/4] Setting up environment...

set "PG_BIN=C:\Program Files\PostgreSQL\19\bin"
if not exist "%PG_BIN%\psql.exe" (
    echo ERROR: PostgreSQL 19 not found at %PG_BIN%
    echo Please install PostgreSQL from https://www.postgresql.org/download/windows/
    pause
    exit /b 1
)
set PATH=%PATH%;%PG_BIN%
echo   PostgreSQL found

if not exist "backend\.env" (
    copy backend\.env.example backend\.env >nul 2>&1
    echo   Created backend\.env (edit password if needed)
)
echo   Environment ready

echo [2/4] Starting Backend API...
start "CSL Backend" cmd /k "cd /d %~dp0\backend && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
echo   Backend starting on http://localhost:8000

echo [3/4] Starting Frontend...
start "CSL Frontend" cmd /k "cd /d %~dp0 && python -m http.server 3000 --bind 0.0.0.0"
echo   Frontend starting on http://localhost:3000

echo [4/4] Opening browser...
timeout /t 3 >nul
start "" "http://localhost:3000"

echo.
echo ============================================================
echo   CSL DICTIONARY IS NOW RUNNING!
echo ============================================================
echo.
echo   Frontend:     http://localhost:3000
echo   Backend API:  http://localhost:8000
echo   API Docs:     http://localhost:8000/docs
echo.
echo   Admin login:  admin@csl-dictionary.org / admin123456
echo.
echo   If pages don't load:
echo   1. Make sure PostgreSQL service is running
echo   2. Edit backend\.env with your correct PostgreSQL password
echo   3. Run setup-database.bat once to initialize database
echo.
echo   Close the two service windows to stop.
echo ============================================================
pause
