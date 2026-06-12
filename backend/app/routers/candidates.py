import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user, require_admin
from app.models import User, Candidate
from app.schemas import (
    CandidateCreate,
    CandidateOut,
    CandidateListResponse,
    ScoreCreate,
    ScoreOut,
    SummaryResponse,
)
from app.services import candidate_service

router = APIRouter(prefix="/candidates", tags=["candidates"])


def _serialize_candidate(candidate: Candidate, scores, is_admin: bool) -> dict:
    skills = json.loads(candidate.skills) if candidate.skills else []
    data = {
        "id": candidate.id,
        "name": candidate.name,
        "email": candidate.email,
        "role_applied": candidate.role_applied,
        "status": candidate.status,
        "skills": skills,
        "summary": candidate.summary,
        "created_at": candidate.created_at,
        "scores": [
            {
                "id": s.id,
                "candidate_id": s.candidate_id,
                "category": s.category,
                "score": s.score,
                "reviewer_id": s.reviewer_id,
                "note": s.note,
                "created_at": s.created_at,
            }
            for s in scores
        ],
    }
    if is_admin:
        data["internal_notes"] = candidate.internal_notes
    return data


@router.post("", response_model=CandidateOut, status_code=status.HTTP_201_CREATED)
async def create_candidate(
    body: CandidateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    candidate = await candidate_service.create_candidate(db, body)
    return _serialize_candidate(candidate, [], is_admin=True)


@router.get("", response_model=CandidateListResponse)
async def list_candidates(
    status: Optional[str] = Query(None),
    role_applied: Optional[str] = Query(None),
    skill: Optional[str] = Query(None),
    keyword: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items, total = await candidate_service.list_candidates(
        db, status, role_applied, skill, keyword, page, page_size
    )
    is_admin = current_user.role == "admin"
    serialized = [_serialize_candidate(c, [], is_admin) for c in items]
    return {"items": serialized, "total": total, "page": page, "page_size": page_size}


@router.get("/{candidate_id}", response_model=CandidateOut)
async def get_candidate(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    candidate = await candidate_service.get_candidate(db, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    is_admin = current_user.role == "admin"
    reviewer_filter = None if is_admin else current_user.id
    scores = await candidate_service.get_scores_for_candidate(db, candidate_id, reviewer_filter)
    return _serialize_candidate(candidate, scores, is_admin)


@router.post("/{candidate_id}/scores", response_model=ScoreOut, status_code=status.HTTP_201_CREATED)
async def submit_score(
    candidate_id: str,
    body: ScoreCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    candidate = await candidate_service.get_candidate(db, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    score = await candidate_service.create_score(db, candidate_id, current_user.id, body)
    return score


@router.post("/{candidate_id}/summary", response_model=SummaryResponse)
async def generate_summary(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    candidate = await candidate_service.get_candidate(db, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    summary = await candidate_service.generate_summary(db, candidate)
    return {"summary": summary}


@router.delete("/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_candidate(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    candidate = await candidate_service.get_candidate(db, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    await candidate_service.soft_delete_candidate(db, candidate)


@router.patch("/{candidate_id}/notes", response_model=CandidateOut)
async def update_notes(
    candidate_id: str,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    candidate = await candidate_service.get_candidate(db, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    updated = await candidate_service.update_candidate_notes(
        db, candidate, body.get("internal_notes", "")
    )
    scores = await candidate_service.get_scores_for_candidate(db, candidate_id)
    return _serialize_candidate(updated, scores, is_admin=True)


@router.get("/{candidate_id}/stream")
async def stream_scores(
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """SSE endpoint streaming score updates."""
    import asyncio

    async def event_generator():
        last_count = 0
        for _ in range(30):  # stream for up to 30 seconds
            scores = await candidate_service.get_scores_for_candidate(db, candidate_id)
            if len(scores) != last_count:
                last_count = len(scores)
                data = json.dumps([
                    {"id": s.id, "category": s.category, "score": s.score}
                    for s in scores
                ])
                yield f"data: {data}\n\n"
            await asyncio.sleep(1)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
