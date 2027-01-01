#!/usr/bin/env python3
"""Install dependencies one by one with verification."""
import subprocess
import sys
import time

packages = [
    ("fastapi", "fastapi==0.109.0"),
    ("uvicorn", "uvicorn[standard]==0.27.0"),
    ("sqlalchemy", "sqlalchemy[asyncio]==2.0.25"),
    ("asyncpg", "asyncpg==0.29.0"),
    ("pydantic", "pydantic==2.5.3"),
    ("pydantic_settings", "pydantic-settings==2.1.0"),
    ("jose", "python-jose[cryptography]==3.3.0"),
    ("passlib", "passlib[bcrypt]==1.7.4"),
    ("multipart", "python-multipart==0.0.6"),
    ("dotenv", "python-dotenv==1.0.0"),
    ("alembic", "alembic==1.13.1"),
    ("httpx", "httpx==0.26.0"),
]

def run_cmd(cmd, timeout=300):
    """Run command and return (success, output)."""
    try:
        result = subprocess.run(
            cmd, shell=True, capture_output=True, text=True, timeout=timeout
        )
        return result.returncode == 0, result.stdout + result.stderr
    except subprocess.TimeoutExpired:
        return False, "Timeout"
    except Exception as e:
        return False, str(e)

def verify_import(module_name):
    """Verify a module can be imported."""
    try:
        __import__(module_name)
        return True
    except ImportError:
        return False

def main():
    print("=" * 60)
    print("Installing CSL Dictionary Dependencies")
    print("=" * 60)
    
    failed = []
    
    for module_name, pkg_spec in packages:
        print(f"\n[{len(failed)+1}/{len(packages)}] Installing {pkg_spec}...")
        
        # Install
        success, output = run_cmd(f'"{sys.executable}" -m pip install {pkg_spec}')
        
        if success:
            # Verify
            if verify_import(module_name):
                print(f"  ✓ {module_name} installed and verified")
            else:
                print(f"  ⚠ {module_name} installed but import failed")
                failed.append(module_name)
        else:
            print(f"  ✗ {module_name} installation failed")
            print(f"     Error: {output[:200]}")
            failed.append(module_name)
        
        time.sleep(1)  # Brief pause between packages
    
    print("\n" + "=" * 60)
    if failed:
        print(f"FAILED ({len(failed)}/{len(packages)}): {', '.join(failed)}")
        return 1
    else:
        print("ALL PACKAGES INSTALLED AND VERIFIED!")
        return 0

if __name__ == "__main__":
    sys.exit(main())