# TechKraft Candidate Scoring & Review Dashboard

Internal candidate scoring and review dashboard for TechKraft's recruitment workflow.

## Stack

- **Backend**: Python 3.11, FastAPI, SQLAlchemy async, aiosqlite, JWT auth
- **Frontend**: React 18, Vite, React Router v6, Axios
- **Database**: SQLite (file: `./data/techkraft.db`)
- **Containerization**: Docker Compose

---

## 1. Setup & Run

```bash
cp .env.example .env
# Edit .env and set a strong SECRET_KEY
docker compose up --build
```

- Backend API: http://localhost:8000
- Frontend: http://localhost:5173
- API docs (Swagger): http://localhost:8000/docs

---

## 2. Seed Users

The `/auth/register` endpoint always creates `reviewer` role accounts. To create an **admin** user, use the seed script inside the backend container:

```bash
# After docker compose up --build
docker compose exec backend python seed_admin.py admin@techkraft.com securepass123
```

Or run it locally (requires the venv with requirements installed):

```bash
cd backend
SECRET_KEY=your-secret-key DATABASE_URL=sqlite+aiosqlite:///./data/techkraft.db \
  python seed_admin.py admin@techkraft.com securepass123
```

---

## 3. Example curl Commands

```bash
# Register a reviewer
curl -X POST http://localhost:8000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"reviewer@test.com","password":"pass123"}'

# Login (returns access_token)
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"reviewer@test.com","password":"pass123"}'

# List candidates (replace <token>)
curl http://localhost:8000/candidates \
  -H "Authorization: Bearer <token>"

# Create candidate (admin token required)
curl -X POST http://localhost:8000/candidates \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com","role_applied":"Backend Engineer","skills":["Python","FastAPI"]}'

# Submit a score
curl -X POST http://localhost:8000/candidates/<id>/scores \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"category":"Technical","score":4,"note":"Strong fundamentals"}'

# Generate AI summary (takes ~2s)
curl -X POST http://localhost:8000/candidates/<id>/summary \
  -H "Authorization: Bearer <token>"

# Soft-delete candidate (admin only)
curl -X DELETE http://localhost:8000/candidates/<id> \
  -H "Authorization: Bearer <token>"
```

---

## 4. Debugging: Bug Identification

The following snippet has a critical performance bug:

```python
# BUGGY
def search_candidates(status, keyword, page, page_size):
    all_candidates = db.execute("SELECT * FROM candidates").fetchall()
    filtered = [c for c in all_candidates if c["status"] == status]
    offset = (page - 1) * page_size
    return filtered[offset : offset + page_size]
```

**Bug**: Full table scan — fetches ALL rows into memory, filters in Python, then slices. At scale (10k+ candidates) this is O(n) memory and CPU on every request. The total count returned is also wrong (it reflects the Python-filtered slice, not the true DB count).

**Fix**: Push all filtering and pagination into SQL:

```python
query = (
    select(Candidate)
    .where(Candidate.status == status, Candidate.name.ilike(f"%{keyword}%"))
    .offset((page - 1) * page_size)
    .limit(page_size)
)
count_query = (
    select(func.count())
    .select_from(Candidate)
    .where(Candidate.status == status, Candidate.name.ilike(f"%{keyword}%"))
)
```

This is exactly what `candidate_service.list_candidates()` does in this project.

---

## 5. Architecture Decision Records (ADRs)

**ADR 1: SQLite over DynamoDB/Postgres**
- **Context**: Need a DB that works with zero external dependencies in Docker Compose.
- **Decision**: SQLite via `aiosqlite` + SQLAlchemy async.
- **Trade-off**: Not suitable for high-concurrency writes at production scale; fine for a take-home demo. Swapping `DATABASE_URL` to `postgresql+asyncpg://...` requires no ORM layer changes.

**ADR 2: FastAPI over Flask/Django**
- **Context**: Need async support for the mock LLM endpoint (2s delay), auto-generated OpenAPI docs, and Pydantic v2 validation.
- **Decision**: FastAPI with async route handlers throughout.
- **Trade-off**: Smaller ecosystem than Django; no built-in admin panel.

**ADR 3: JWT in localStorage vs HttpOnly cookie**
- **Context**: SPA frontend needs to attach token to every API request.
- **Decision**: localStorage with an Axios request interceptor for simplicity.
- **Trade-off**: Vulnerable to XSS. Production would use HttpOnly cookies with CSRF protection and a `SameSite=Strict` policy.

---

## 6. Learning Reflection

Building this project was my first time wiring SQLAlchemy async with aiosqlite end-to-end in a fully async FastAPI application. The trickiest part was ensuring proper session lifecycle management across the dependency injection chain. Given more time I would add the SSE streaming endpoint for live score updates, replace localStorage JWT storage with HttpOnly cookies, and add proper refresh token rotation for production use.

---

## Running Tests

```bash
cd backend
pip install -r requirements.txt
pytest tests/ -v
```
