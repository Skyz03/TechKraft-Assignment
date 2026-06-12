"""
Run this script to create an admin user in the database.
Usage: python seed_admin.py <email> <password>
"""
import asyncio
import sys
import os
from uuid import uuid4
from datetime import datetime, timezone

# Ensure the app package is importable
sys.path.insert(0, os.path.dirname(__file__))

from app.database import AsyncSessionLocal, init_db
from app.models import User
from app.auth import hash_password
from sqlalchemy import select


async def seed_admin(email: str, password: str):
    await init_db()
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.email == email))
        if result.scalar_one_or_none():
            print(f"User {email} already exists.")
            return
        user = User(
            id=str(uuid4()),
            email=email,
            password_hash=hash_password(password),
            role="admin",
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        db.add(user)
        await db.commit()
        print(f"Admin user created: {email}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python seed_admin.py <email> <password>")
        sys.exit(1)
    asyncio.run(seed_admin(sys.argv[1], sys.argv[2]))
