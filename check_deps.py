import sys

modules = [
    'fastapi', 'uvicorn', 'sqlalchemy', 'asyncpg',
    'pydantic', 'pydantic_settings', 'jose', 'passlib',
    'multipart', 'dotenv', 'alembic', 'httpx'
]

for m in modules:
    try:
        __import__(m)
    except ImportError:
        print(f"Missing: {m}")
        sys.exit(1)

print("OK")
sys.exit(0)