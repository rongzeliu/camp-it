# camp-it

Team-based scheduling and operations tool for multi-day camps and events, initially built to help plan my church's summer camp.

**Live app:** https://camp-it-lyart.vercel.app

## Features

- **Camp management:** Create camps with a dual-month drag-to-select date range picker, masked join codes with Show/Copy controls, structure cloning across years, and a soft-delete trash bin with restore and permanent delete.
- **Interactive scheduling:** Multi-day calendar schedule builder with drag-to-create, drag-to-move, edge-resize, copy-day duplication, same-day block shifting, live NOW/UP NEXT status banner, and print-ready views.
- **Station rotations & overrides:** Class-by-station rotation matrix with automatic overlap warnings and coordinator override controls, per-class and per-station schedule views, and leader override tracking.
- **Teams, roster & roles:** Assign teams to a class or station, manage leaders with role-based permissions (`coord`, `csj`, `leader`), and let staff join directly via camp code.
- **Points & live leaderboard:** Append-only point event ledger linked to activities and a live-polling animated stacked bar chart leaderboard.
- **Tasks & Google Drive sync:** Coordinator/CSJ task tracker and one-way Google Drive sync (`<Camp Folder> / <Station> / Day <N>`) powered by Google OAuth.
- **Customizable appearance:** Light, Dark, and Auto modes with selectable camp accent themes.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, React Router
- **Backend:** FastAPI, SQLAlchemy, Alembic, PostgreSQL
- **Auth & Integrations:** Google OAuth 2.0 (HMAC-signed `HttpOnly` session cookies), Google Drive API
- **Deployment:** Vercel (Edge CDN for Vite SPA + Python Serverless Functions for FastAPI) and Neon Serverless Postgres

## Architecture

![System Architecture](docs/architecture.svg)

## Local Development

### Prerequisites
- Node.js 20+
- Python 3.12+
- PostgreSQL

### 1. Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Update DATABASE_URL and Google OAuth credentials in backend/.env
python -m app.bootstrap_db
alembic upgrade head
uvicorn app.main:app --reload
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173` and proxies API requests to `http://localhost:8000` in development.

## Verification

```bash
# Frontend lint and production build
cd frontend && npm run lint && npm run build

# Backend integration tests
backend/venv/bin/python -m unittest discover -s backend/tests -v
```

## Deployment

Pushes to `main` automatically deploy to Vercel via `vercel.json`:
- Static assets from `frontend/dist` are served from the Vercel Edge CDN.
- `/api/*` routes to `api/index.py`, which automatically verifies the PostgreSQL schema and runs pending Alembic migrations against Neon on cold start.
