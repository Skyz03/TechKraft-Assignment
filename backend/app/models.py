from sqlalchemy import Column, Text, Integer, Index, ForeignKey
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Text, primary_key=True)
    email = Column(Text, unique=True, nullable=False)
    password_hash = Column(Text, nullable=False)
    role = Column(Text, nullable=False, default="reviewer")
    created_at = Column(Text, nullable=False)


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Text, primary_key=True)
    name = Column(Text, nullable=False)
    email = Column(Text, unique=True, nullable=False)
    role_applied = Column(Text, nullable=False)
    status = Column(Text, nullable=False, default="new")
    skills = Column(Text, nullable=False)
    internal_notes = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    created_at = Column(Text, nullable=False)
    deleted_at = Column(Text, nullable=True)

    __table_args__ = (
        Index("ix_candidates_status", "status"),
        Index("ix_candidates_role_applied", "role_applied"),
    )


class Score(Base):
    __tablename__ = "scores"

    id = Column(Text, primary_key=True)
    candidate_id = Column(Text, ForeignKey("candidates.id"), nullable=False)
    category = Column(Text, nullable=False)
    score = Column(Integer, nullable=False)
    reviewer_id = Column(Text, nullable=False)
    note = Column(Text, nullable=True)
    created_at = Column(Text, nullable=False)

    __table_args__ = (Index("ix_scores_candidate_id", "candidate_id"),)
