# TechKraft Candidate Dashboard

Internal candidate scoring and review dashboard for TechKraft's recruitment workflow.

---

## Tech Stack

| Layer     | Technology                                              |
|-----------|---------------------------------------------------------|
| Backend   | Python 3.11, FastAPI, SQLAlchemy async, aiosqlite, JWT  |
| Frontend  | React 18, Vite, React Router v6, Axios                  |
| Database  | SQLite (file: `./data/techkraft.db`)                    |
| Container | Docker, Docker Compose, Nginx                           |

---

## Project Structure

```
Vite-TechKraft/
├── backend/
│   ├── app/
│   │   ├── routers/         # auth, candidates API routes
│   │   ├── services/        # business logic
│   │   ├── auth.py          # JWT + password hashing
│   │   ├── database.py      # async SQLAlchemy setup
│   │   ├── models.py        # User, Candidate, Score
│   │   ├── schemas.py       # Pydantic request/response models
│   │   └── main.py          # FastAPI app entry point
│   ├── tests/
│   ├── seed_admin.py        # CLI to create the first admin user
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios API clients
│   │   ├── components/      # Shared UI components
│   │   └── pages/           # Login, CandidateList, CandidateDetail
│   ├── nginx.conf           # Production Nginx config (used in Docker)
│   ├── vite.config.js
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Option A — Running Locally (No Docker)

### Prerequisites

- Python 3.11+
- Node.js 20+
- npm

### Step 1 — Configure environment

```bash
cp .env.example .env
```

Open `.env` and set a strong `SECRET_KEY`:

```env
SECRET_KEY=replace-with-a-long-random-string
DATABASE_URL=sqlite+aiosqlite:///./data/techkraft.db
```

Generate a random key:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### Step 2 — Start the backend

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv

# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create the database directory
mkdir -p data

# Start the API server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Backend: **http://localhost:8000**
- Swagger UI: **http://localhost:8000/docs**

### Step 3 — Create the first admin user

In a second terminal (with the venv activated):

```bash
cd backend
python seed_admin.py admin@example.com yourpassword
```

To create a reviewer account, use the `/auth/register` endpoint instead (all self-registered accounts are `reviewer` role).

### Step 4 — Start the frontend

```bash
cd frontend
npm install
npm run dev
```

- Frontend: **http://localhost:5173**

The Vite dev server proxies `/auth`, `/candidates`, and `/health` automatically to `http://localhost:8000`.

---

## Option B — Running with Docker Compose

### Prerequisites

- Docker 24+
- Docker Compose v2 (`docker compose` — note: no hyphen)

### Step 1 — Configure environment

```bash
cp .env.example .env
```

Set your `SECRET_KEY` in `.env` (same as above).

### Step 2 — Build and start

```bash
docker compose up --build -d
```

- Frontend (Nginx): **http://localhost**  (port 80)
- Backend API: **http://localhost:8000**
- Swagger UI: **http://localhost:8000/docs**

### Step 3 — Seed the admin user

```bash
docker compose exec backend python seed_admin.py admin@example.com yourpassword
```

### Useful commands

```bash
# View all logs
docker compose logs -f

# View backend logs only
docker compose logs -f backend

# Rebuild after code changes
docker compose up --build -d

# Stop everything
docker compose down

# Stop and wipe volumes (resets the database)
docker compose down -v
```

---

## Option C — Deploying to a Linux Server

### 1 — Install Docker on the server

```bash
# Ubuntu / Debian
sudo apt update
sudo apt install -y docker.io docker-compose-plugin git curl

# Add your user to the docker group, then re-login
sudo usermod -aG docker $USER
```

### 2 — Copy the project to the server

```bash
# From your local machine:
scp -r ./Vite-TechKraft user@your-server-ip:/opt/techkraft

# — or — clone directly on the server:
ssh user@your-server-ip
git clone <repo-url> /opt/techkraft
```

### 3 — Configure and deploy

```bash
cd /opt/techkraft

# Set environment variables
cp .env.example .env
nano .env          # set SECRET_KEY

# Create persistent database directory
mkdir -p data

# Build and start services
docker compose up --build -d

# Create the admin user
docker compose exec backend python seed_admin.py admin@yourdomain.com yourpassword
```

### 4 — Set up HTTPS with Nginx + Certbot (recommended)

If you have a domain pointing at this server, add a host-level Nginx reverse proxy:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

Create `/etc/nginx/sites-available/techkraft`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass         http://localhost:80;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }

    location /api/ {
        proxy_pass         http://localhost:8000/;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/techkraft /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Issue an SSL certificate
sudo certbot --nginx -d yourdomain.com
```

### 5 — Auto-restart on reboot

Docker Compose services already use `restart: unless-stopped`, so they survive server reboots automatically once started.

---

## Environment Variables

| Variable       | Required | Default                                   | Description                     |
|----------------|----------|-------------------------------------------|---------------------------------|
| `SECRET_KEY`   | Yes      | —                                         | JWT signing secret              |
| `DATABASE_URL` | No       | `sqlite+aiosqlite:///./data/techkraft.db` | SQLAlchemy async database URL   |

---

## API Reference

| Method | Endpoint                          | Auth  | Role    | Description                          |
|--------|-----------------------------------|-------|---------|--------------------------------------|
| POST   | `/auth/login`                     | No    | —       | Login, returns JWT access token      |
| POST   | `/auth/register`                  | No    | —       | Register (always creates `reviewer`) |
| GET    | `/candidates`                     | JWT   | Any     | List + filter candidates             |
| POST   | `/candidates`                     | JWT   | Admin   | Create a candidate                   |
| GET    | `/candidates/{id}`                | JWT   | Any     | Candidate detail + scores            |
| POST   | `/candidates/{id}/scores`         | JWT   | Any     | Submit a score                       |
| POST   | `/candidates/{id}/summary`        | JWT   | Any     | Generate AI summary                  |
| PATCH  | `/candidates/{id}/notes`          | JWT   | Admin   | Update internal notes                |
| DELETE | `/candidates/{id}`                | JWT   | Admin   | Soft-delete a candidate              |
| GET    | `/candidates/{id}/stream`         | JWT   | Any     | SSE stream of live score updates     |
| GET    | `/health`                         | No    | —       | Health check                         |

Query parameters for `GET /candidates`:

| Param        | Type   | Description                       |
|--------------|--------|-----------------------------------|
| `status`     | string | Filter by status                  |
| `role_applied` | string | Filter by applied role          |
| `skill`      | string | Filter by skill keyword           |
| `keyword`    | string | Full-text search (name / email)   |
| `page`       | int    | Page number (default: 1)          |
| `page_size`  | int    | Results per page (default: 20, max: 50) |

---

## User Roles

| Role       | Capabilities                                                           |
|------------|------------------------------------------------------------------------|
| `admin`    | Create/delete candidates, view internal notes, view all scores         |
| `reviewer` | View candidates, submit scores, view their own scores only             |

---

## Example curl Commands

```bash
# Login
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"yourpassword"}'

# List candidates (replace <token>)
curl http://localhost:8000/candidates \
  -H "Authorization: Bearer <token>"

# Create a candidate (admin token)
curl -X POST http://localhost:8000/candidates \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com","role_applied":"Backend Engineer","skills":["Python","FastAPI"]}'

# Submit a score
curl -X POST http://localhost:8000/candidates/<id>/scores \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"category":"Technical","score":4,"note":"Strong fundamentals"}'

# Generate summary
curl -X POST http://localhost:8000/candidates/<id>/summary \
  -H "Authorization: Bearer <token>"

# Soft-delete (admin only)
curl -X DELETE http://localhost:8000/candidates/<id> \
  -H "Authorization: Bearer <token>"
```

---

## Running Tests

```bash
cd backend
pytest tests/ -v
```

---

## Data Persistence

The SQLite database is stored at `./data/techkraft.db` on the host and is mounted into the backend container. It survives container restarts and rebuilds.

To back up:
```bash
cp data/techkraft.db data/techkraft.db.bak
```

To reset:
```bash
docker compose down
rm data/techkraft.db
docker compose up -d
docker compose exec backend python seed_admin.py admin@example.com yourpassword
```
