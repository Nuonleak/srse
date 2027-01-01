#!/usr/bin/env python3
"""
Data Migration Script: Migrate CSL Dictionary data from data.js to PostgreSQL.

Usage:
    python scripts/migrate_data.py [--clear] [--dry-run]
"""
import asyncio
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

# Add backend to path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.dialects.postgresql import insert

from app.config import settings
from app.database import init_db, get_db, engine, async_session_maker
from app.models.category import Category
from app.models.sign import Sign
from app.models.user import User
from app.core.security import get_password_hash