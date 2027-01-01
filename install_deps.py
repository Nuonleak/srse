#!/usr/bin/env python3
"""Install dependencies synchronously."""
import subprocess
import sys

packages = [
    "fastapi==0.109.0",
    "uvicorn[standard]==0.27.0",
    "sqlalchemy[asyncio]==2.0.25",
    "asyncpg==0.29.0",
    "pydantic==2.5.3",
    "pydantic-settings==2.1.0",
    "python-jose[cryptography]==3.3.0",
    "passlib[bcrypt]==1.7.4",
    "python-multipart==0.0.6",
    "python-dotenv==1.0.0",
    "alembic==1.13.1",
    "httpx==0.26.0",
]

def install_package(pkg):
    print(f"Installing {pkg}...")
    result = subprocess.run(
        [sys.executable, "-m", "pip", "install", pkg],
        capture_output=True,
        text=True,
        timeout=300
    )
    if result.returncode == 0:
        print(f"  ✓ {pkg}")
    else:
        print(f"  ✗ {pkg}: {result.stderr}")
    return result.returncode == 0

def main():
    print("Installing dependencies...")
    failed = []
    for pkg in packages:
        if not install_package(pkg):
            failed.append(pkg)
    
    if failed:
        print(f"\nFailed packages: {failed}")
        return 1
    print("\nAll packages installed successfully!")
    return 0

if __name__ == "__main__":
    sys.exit(main())