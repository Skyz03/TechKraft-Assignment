import json
import asyncio
from datetime import datetime, timezone
from uuid import uuid4
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_

from app.models import Candidate, Score
from app.schemas import CandidateCreate, ScoreCreate


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def create_candidate(db: AsyncSession, data: CandidateCreate) -> Candidate:
    candidate = Candidate(
        id=str(uuid4()),
        name=data.name,
        email=data.email,
        role_applied=data.role_applied,
        status=data.status,
        skills=json.dumps(data.skills),
        internal_notes=data.internal_notes,
        created_at=_now(),
    )
    db.add(candidate)
    await db.commit()
    await db.refresh(candidate)
    return candidate


async def list_candidates(
    db: AsyncSession,
    status: Optional[str],
    role_applied: Optional[str],
    skill: Optional[str],
    keyword: Optional[str],
    page: int,
    page_size: int,
) -> tuple[list[Candidate], int]:
    filters = [Candidate.deleted_at.is_(None)]

    if status:
        filters.append(Candidate.status == status)
    if role_applied:
        filters.append(Candidate.role_applied.ilike(f"%{role_applied}%"))
    if keyword:
        filters.append(
            (Candidate.name.ilike(f"%{keyword}%")) | (Candidate.email.ilike(f"%{keyword}%"))
        )
    if skill:
        filters.append(Candidate.skills.ilike(f"%{skill}%"))

    where_clause = and_(*filters)

    count_q = await db.execute(
        select(func.count()).select_from(Candidate).where(where_clause)
    )
    total = count_q.scalar_one()

    result = await db.execute(
        select(Candidate)
        .where(where_clause)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .order_by(Candidate.created_at.desc())
    )
    items = result.scalars().all()
    return list(items), total


async def get_candidate(db: AsyncSession, candidate_id: str) -> Optional[Candidate]:
    result = await db.execute(
        select(Candidate).where(
            Candidate.id == candidate_id, Candidate.deleted_at.is_(None)
        )
    )
    return result.scalar_one_or_none()


async def get_scores_for_candidate(
    db: AsyncSession, candidate_id: str, reviewer_id: Optional[str] = None
) -> list[Score]:
    filters = [Score.candidate_id == candidate_id]
    if reviewer_id:
        filters.append(Score.reviewer_id == reviewer_id)

    result = await db.execute(
        select(Score).where(and_(*filters)).order_by(Score.created_at.desc())
    )
    return list(result.scalars().all())


async def create_score(
    db: AsyncSession, candidate_id: str, reviewer_id: str, data: ScoreCreate
) -> Score:
    score = Score(
        id=str(uuid4()),
        candidate_id=candidate_id,
        category=data.category,
        score=data.score,
        reviewer_id=reviewer_id,
        note=data.note,
        created_at=_now(),
    )
    db.add(score)
    await db.commit()
    await db.refresh(score)
    return score


async def generate_summary(db: AsyncSession, candidate: Candidate) -> str:
    await asyncio.sleep(2)
    skills = json.loads(candidate.skills) if candidate.skills else []
    summary = (
        f"{candidate.name} is applying for the {candidate.role_applied} role. "
        f"Their key skills include: {', '.join(skills) if skills else 'N/A'}. "
        f"Current status: {candidate.status}. "
        "Overall the candidate demonstrates strong potential based on submitted scores and profile."
    )
    candidate.summary = summary
    await db.commit()
    return summary


async def soft_delete_candidate(db: AsyncSession, candidate: Candidate) -> None:
    candidate.deleted_at = _now()
    await db.commit()


async def update_candidate_notes(
    db: AsyncSession, candidate: Candidate, internal_notes: str
) -> Candidate:
    candidate.internal_notes = internal_notes
    await db.commit()
    await db.refresh(candidate)
    return candidate
