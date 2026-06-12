import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

from app.main import app
from app.database import Base, get_db
from app.auth import hash_password, create_access_token
from app.models import User, Candidate
from datetime import datetime, timezone
from uuid import uuid4

TEST_DB_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(TEST_DB_URL, echo=False)
TestSessionLocal = async_sessionmaker(test_engine, expire_on_commit=False, class_=AsyncSession)


async def override_get_db():
    async with TestSessionLocal() as session:
        yield session


app.dependency_overrides[get_db] = override_get_db


@pytest_asyncio.fixture(autouse=True)
async def setup_db():
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


async def _seed_admin(db: AsyncSession) -> User:
    user = User(
        id=str(uuid4()),
        email="admin@test.com",
        password_hash=hash_password("adminpass"),
        role="admin",
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


async def _seed_reviewer(db: AsyncSession, email: str = "reviewer@test.com") -> User:
    user = User(
        id=str(uuid4()),
        email=email,
        password_hash=hash_password("reviewerpass"),
        role="reviewer",
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


def _token(user: User) -> str:
    return create_access_token({"sub": user.id, "role": user.role})


@pytest.mark.asyncio
async def test_create_candidate_and_get():
    async with TestSessionLocal() as db:
        admin = await _seed_admin(db)

    token = _token(admin)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        create_resp = await client.post(
            "/candidates",
            json={
                "name": "Alice Smith",
                "email": "alice@example.com",
                "role_applied": "Backend Engineer",
                "skills": ["Python", "FastAPI"],
            },
            headers={"Authorization": f"Bearer {token}"},
        )
        assert create_resp.status_code == 201, create_resp.text
        candidate_id = create_resp.json()["id"]

        get_resp = await client.get(
            f"/candidates/{candidate_id}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert get_resp.status_code == 200
        data = get_resp.json()
        assert data["name"] == "Alice Smith"
        assert data["email"] == "alice@example.com"
        assert data["role_applied"] == "Backend Engineer"
        assert "Python" in data["skills"]


@pytest.mark.asyncio
async def test_reviewer_cannot_see_other_reviewer_scores():
    async with TestSessionLocal() as db:
        admin = await _seed_admin(db)
        reviewer1 = await _seed_reviewer(db, "r1@test.com")
        reviewer2 = await _seed_reviewer(db, "r2@test.com")

    admin_token = _token(admin)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # create candidate as admin
        resp = await client.post(
            "/candidates",
            json={
                "name": "Bob Jones",
                "email": "bob@example.com",
                "role_applied": "Frontend Engineer",
                "skills": ["React"],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resp.status_code == 201
        cid = resp.json()["id"]

        # reviewer1 submits a score
        r1_token = _token(reviewer1)
        await client.post(
            f"/candidates/{cid}/scores",
            json={"category": "Technical", "score": 4},
            headers={"Authorization": f"Bearer {r1_token}"},
        )

        # reviewer2 submits a score
        r2_token = _token(reviewer2)
        await client.post(
            f"/candidates/{cid}/scores",
            json={"category": "Communication", "score": 3},
            headers={"Authorization": f"Bearer {r2_token}"},
        )

        # reviewer1 fetches detail — should only see their own score
        r1_detail = await client.get(
            f"/candidates/{cid}",
            headers={"Authorization": f"Bearer {r1_token}"},
        )
        scores_r1 = r1_detail.json()["scores"]
        assert len(scores_r1) == 1
        assert scores_r1[0]["reviewer_id"] == reviewer1.id

        # reviewer2 fetches detail — should only see their own score
        r2_detail = await client.get(
            f"/candidates/{cid}",
            headers={"Authorization": f"Bearer {r2_token}"},
        )
        scores_r2 = r2_detail.json()["scores"]
        assert len(scores_r2) == 1
        assert scores_r2[0]["reviewer_id"] == reviewer2.id


@pytest.mark.asyncio
async def test_role_not_accepted_at_registration():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/auth/register",
            json={"email": "hacker@test.com", "password": "pass123", "role": "admin"},
        )
        assert resp.status_code == 201
        assert resp.json()["role"] == "reviewer"
