<# 
.SYNOPSIS
    Complete CSL Dictionary Setup - Installs EVERYTHING automatically

.NOTES
    MUST RUN AS ADMINISTRATOR!
    Right-click PowerShell -> "Run as Administrator"
    Then: .\install-all.ps1
#>

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $scriptDir

# Check Admin
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
# ============================================================
# 1. INSTALL CHOCOLATEY
# ============================================================
Write-Host "[1/8] Checking Chocolatey..." -ForegroundColor Green -NoNewline
if (-not (Get-Command choco -ErrorAction SilentlyContinue)) {
    Write-Host " Installing..." -ForegroundColor Yellow
    Set-ExecutionPolicy Bypass -Scope Process -Force
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
    $env:PATH += ";$env:ChocolateyInstall\bin"
    Write-Host " ✓" -ForegroundColor Green
} else {
    Write-Host " ✓" -ForegroundColor Green
}

# ============================================================
# 2. INSTALL PYTHON
# ============================================================
Write-Host "[2/8] Installing Python $pythonVersion..." -ForegroundColor Green
choco install python --version=$pythonVersion -y --no-progress
refreshenv
Write-Host " ✓ Python installed" -ForegroundColor Green
# ============================================================
# 3. INSTALL POSTGRESQL (Silent)
# ============================================================
Write-Host "[3/8] Installing PostgreSQL $pgVersion..." -ForegroundColor Green
choco install postgresql --version=$pgVersion -y --no-progress --params "/Password:$pgPassword /Port:5432"
refreshenv

$pgBin = "C:\Program Files\PostgreSQL\$pgVersion\bin"
if (Test-Path $pgBin) { $env:PATH += ";$pgBin" }

Write-Host "   Waiting for PostgreSQL service..." -ForegroundColor Gray
Start-Sleep -Seconds 15

Write-Host " ✓ PostgreSQL installed" -ForegroundColor Green

# ============================================================
# 4. INSTALL NODE.JS
# ============================================================
Write-Host "[4/8] Installing Node.js LTS..." -ForegroundColor Green
choco install nodejs-lts -y --no-progress
refreshenv
Write-Host " ✓ Node.js installed" -ForegroundColor Green
    Write-Error "MUST RUN AS ADMINISTRATOR!"
    Write-Host "Right-click PowerShell -> 'Run as Administrator'" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
# ============================================================
# 5. CREATE DATABASE
# ============================================================
Write-Host "[5/8] Creating database 'csl_dictionary'..." -ForegroundColor Green
& psql -U postgres -c "CREATE DATABASE csl_dictionary;" 2>$null
if ($LASTEXITCODE -ne 0) { Write-Host "   Database may already exist" -ForegroundColor Yellow }
else { Write-Host "   Database created" -ForegroundColor Green }

# Test connection
& psql -U postgres -d csl_dictionary -c "SELECT 'OK';" | Out-Null
Write-Host " ✓ Database ready" -ForegroundColor Green

# ============================================================
# 6. PYTHON ENV & DEPENDENCIES
# ============================================================
Write-Host "[6/8] Setting up Python environment..." -ForegroundColor Green
if (-not (Test-Path "backend\venv")) { python -m venv backend\venv }
& backend\venv\Scripts\pip install --upgrade pip -q
& backend\venv\Scripts\pip install -r backend\requirements.txt -q
Write-Host " ✓ Dependencies installed" -ForegroundColor Green
# ============================================================
# 7. CONFIGURE .env
# ============================================================
Write-Host "[7/8] Configuring backend\.env..." -ForegroundColor Green
if (-not (Test-Path "backend\.env")) { Copy-Item backend\.env.example backend\.env }

$envContent = Get-Content backend\.env -Raw
$envContent = $envContent -replace 'DATABASE_URL=.*', "DATABASE_URL=postgresql+asyncpg://postgres:$pgPassword@localhost:5432/csl_dictionary"
$secretKey = [System.Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
$envContent = $envContent -replace 'SECRET_KEY=.*', "SECRET_KEY=$secretKey"
Set-Content backend\.env -Value $envContent
Write-Host " ✓ Configuration saved" -ForegroundColor Green

# ============================================================
# 8. MIGRATIONS & DATA IMPORT
# ============================================================
Write-Host "[8/8] Running migrations & importing data..." -ForegroundColor Green
cd backend
& venv\Scripts\python -m alembic upgrade head
& venv\Scripts\python scripts\migrate_data.py
cd ..

# Create admin user
cd backend
& venv\Scripts\python -c "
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

Write-Host "`n============================================================" -ForegroundColor Cyan
Write-Host "   INSTALLATION COMPLETE!" -ForegroundColor Yellow
Write-Host "============================================================`n" -ForegroundColor Cyan

Write-Host "Credentials:" -ForegroundColor White
Write-Host "  PostgreSQL: postgres / $pgPassword" -ForegroundColor Gray
Write-Host "  Admin:      admin@csl-dictionary.org / admin123456" -ForegroundColor Gray
Write-Host ""
Write-Host "To start: Double-click start.bat" -ForegroundColor Yellow
Write-Host "Or run: .\start.bat" -ForegroundColor White
Write-Host ""
Write-Host "Access:" -ForegroundColor Cyan
Write-Host "  Frontend:  http://localhost:3000" -ForegroundColor White
Write-Host "  API Docs:  http://localhost:8000/docs" -ForegroundColor White

$startNow = Read-Host "`nStart now? (Y/n)"
if ($startNow -match '^[Yy]') { & .\start.bat }
else { Read-Host "Press Enter to exit" }
    exit 1
}

Write-Host "`n============================================================" -ForegroundColor Cyan
Write-Host "   CSL DICTIONARY - COMPLETE AUTOMATED INSTALLER" -ForegroundColor Yellow
Write-Host "============================================================`n" -ForegroundColor Cyan

# Config
$pgPassword = "csl2024secure"
$pgVersion = "16"
$pythonVersion = "3.12"

Write-Host "Config: PostgreSQL pwd=$pgPassword, Python=$pythonVersion`n" -ForegroundColor Gray