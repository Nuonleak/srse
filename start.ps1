# CSL Dictionary - PowerShell Startup Script
Write-Host "`n============================================================"
Write-Host "  CAMBODIAN SIGN LANGUAGE (CSL) DICTIONARY"
Write-Host "============================================================`n"

# Check project root
if (-not (Test-Path "backend\app\main.py")) {
    Write-Error "ERROR: Run from KSL project root directory!"
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "[1/6] Project structure... OK"

# Find PostgreSQL
$pgBin = "C:\Program Files\PostgreSQL\19\bin"
if (-not (Test-Path "$pgBin\psql.exe")) {
    Write-Error "PostgreSQL not found at $pgBin"
    Read-Host "Press Enter to exit"
    exit 1
}
$env:PATH += ";$pgBin"
Write-Host "Found PostgreSQL: $pgBin"

# Check Python dependencies
Write-Host "[3/6] Checking Python dependencies..."
try {
    python -c "import fastapi, uvicorn, sqlalchemy, asyncpg, pydantic, pydantic_settings, jose, passlib, multipart, dotenv, alembic, httpx" 2>$null
    Write-Host "All Python dependencies found"
} catch {
    Write-Host "`n============================================================"
    Write-Host "  MISSING PYTHON DEPENDENCIES"
    Write-Host "============================================================`n"
    Write-Host "Run in PowerShell (Admin):"
    Write-Host "pip install fastapi==0.109.0 uvicorn[standard]==0.27.0"
    Write-Host "pip install sqlalchemy[asyncio]==2.0.25 asyncpg==0.29.0"
    Write-Host "pip install pydantic==2.5.3 pydantic-settings==2.1.0"
    Write-Host "pip install python-jose[cryptography]==3.3.0 passlib[bcrypt]==1.7.4"
    Write-Host "pip install python-multipart==0.0.6 python-dotenv==1.0.0"
    Write-Host "pip install alembic==1.13.1 httpx==0.26.0"
    Read-Host "Press Enter to exit"
    exit 1
}

# Configure .env
if (-not (Test-Path "backend\.env")) {
    Copy-Item backend\.env.example backend\.env
    $c = Get-Content backend\.env -Raw
    $c = $c -replace 'DATABASE_URL=.*', 'DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/csl_dictionary'
    $k = [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
    $c = $c -replace 'SECRET_KEY=.*', "SECRET_KEY=$k"
    Set-Content backend\.env -Value $c
    Write-Host "[Config] Created backend\.env"
}

# Test database
Write-Host "[4/6] Testing database..."
$dbTest = python -c "
import asyncio, sys
sys.path.insert(0, 'backend')
from app.config import settings
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
async def test():
    try:
        engine = create_async_engine(settings.DATABASE_URL)
        async with engine.connect() as conn:
            await conn.execute(text('SELECT 1'))
        await engine.dispose()
        return True
    except: return False
result = asyncio.run(test())
sys.exit(0 if result else 1)
" 2>$null

if ($LASTEXITCODE -ne 0) {
    Write-Host "[DB] Connection failed - trying auto-fix..."
    psql -U postgres -c "CREATE DATABASE csl_dictionary;" 2>$null
    $passwords = @("postgres", "csl2024secure", "admin", "123456", "password")
    foreach ($p in $passwords) {
        $c = Get-Content backend\.env -Raw
        $c = $c -replace 'DATABASE_URL=.*', "DATABASE_URL=postgresql+asyncpg://postgres:$p@localhost:5432/csl_dictionary"
        Set-Content backend\.env -Value $c
        $test = python -c "
import asyncio, sys
sys.path.insert(0, 'backend')
from app.config import settings
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
async def test():
    try:
        engine = create_async_engine(settings.DATABASE_URL)
        async with engine.connect() as conn:
            await conn.execute(text('SELECT 1'))
        await engine.dispose()
        return True
    except: return False
result = asyncio.run(test())
sys.exit(0 if result else 1)
        " 2>$null
        if ($LASTEXITCODE -eq 0) { exit 0 }
    }
    Write-Error "Could not connect to PostgreSQL. Check password in backend\.env"
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host "Database connected"

# Run migrations
Write-Host "[5/6] Running migrations..."
Set-Location backend
alembic upgrade head 2>$null
Set-Location ..
cd backend
python scripts\migrate_data.py 2>$null
cd ..

# Start services
Write-Host "[6/6] Starting services..."
Start-Process "cmd" -ArgumentList "/k cd /d $PSScriptRoot && python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload" -WindowStyle Normal
Start-Sleep 3
Start-Process "cmd" -ArgumentList "/k cd /d $PSScriptRoot && python -m http.server 3000 --bind 0.0.0.0" -WindowStyle Normal
Start-Sleep 2

Write-Host "`n============================================================"
Write-Host "   CSL DICTIONARY RUNNING!"
Write-Host "============================================================"
Write-Host "  Frontend:     http://localhost:3000"
Write-Host "  Backend API:  http://localhost:8000"
Write-Host "  API Docs:     http://localhost:8000/docs"
Write-Host ""
Write-Host "  Admin: admin@csl-dictionary.org / admin123456"
Write-Host ""
Start-Process "http://localhost:3000"
Read-Host "Press Enter to exit"