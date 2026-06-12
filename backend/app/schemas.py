from __future__ import annotations
from typing import Optional, List
from pydantic import BaseModel, EmailStr, field_validator


# ── Auth ──────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: str
    email: str
    role: str
    created_at: str

    model_config = {"from_attributes": True}


# ── Scores ────────────────────────────────────────────────────────────────────

class ScoreCreate(BaseModel):
    category: str
    score: int
    note: Optional[str] = None

    @field_validator("score")
    @classmethod
    def score_range(cls, v: int) -> int:
        if not 1 <= v <= 5:
            raise ValueError("score must be between 1 and 5")
        return v


class ScoreOut(BaseModel):
    id: str
    candidate_id: str
    category: str
    score: int
    reviewer_id: str
    note: Optional[str]
    created_at: str

    model_config = {"from_attributes": True}


# ── Candidates ────────────────────────────────────────────────────────────────

class CandidateCreate(BaseModel):
    name: str
    email: EmailStr
    role_applied: str
    status: str = "new"
    skills: List[str]
    internal_notes: Optional[str] = None


class CandidateUpdate(BaseModel):
    name: Optional[str] = None
    role_applied: Optional[str] = None
    status: Optional[str] = None
    skills: Optional[List[str]] = None
    internal_notes: Optional[str] = None


class CandidateOut(BaseModel):
    id: str
    name: str
    email: str
    role_applied: str
    status: str
    skills: List[str]
    internal_notes: Optional[str] = None
    summary: Optional[str] = None
    created_at: str
    scores: List[ScoreOut] = []

    model_config = {"from_attributes": True}


class CandidateListResponse(BaseModel):
    items: List[CandidateOut]
    total: int
    page: int
    page_size: int


class SummaryResponse(BaseModel):
    summary: str
