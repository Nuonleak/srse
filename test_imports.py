import sys

modules = [
    'fastapi',
    'uvicorn',
    'sqlalchemy',
    'asyncpg',
    'pydantic',
    'pydantic_settings',
    'jose',
    'passlib',
    'multipart',
    'dotenv',
    'alembic',
    'httpx'
]

print("Testing imports...")
for mod in modules:
    try:
        __import__(mod)
        print(f"  ✓ {mod}")
    except ImportError as e:
        print(f"  ✗ {mod}: {e}")

print("\nDone!")