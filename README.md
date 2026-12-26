# InsightIQ

InsightIQ is an AI-powered business intelligence and decision support platform.

## Project layout

- `backend/` — FastAPI service (Python)
- `frontend/` — React interface (JavaScript, built with Vite)

## Run locally (macOS)

Needs Python 3.10+ and Node.js 20.19+ or 22.12+.

### Database

Start Postgres.app (database `insightiq_dev`). Optional: `cp .env.example .env` to change the address.

### Backend (Terminal 1, from the project root)

    python3 -m venv .venv            # first time only
    source .venv/bin/activate
    pip install -r backend/requirements.txt
    alembic -c backend/alembic.ini upgrade head   # create or update tables
    uvicorn app.main:app --reload --app-dir backend

Health check: http://127.0.0.1:8000/health

### Frontend (Terminal 2, from the project root)

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. Settings should say "Server and database connected".

## Data storage and checks

Uploaded rows are stored as JSON in the `datasets` table: simple, but each read loads the whole file, hence the 5 MB limit.

    pip install -r backend/requirements-dev.txt
    python -m pytest backend

## Accounts

Passwords are hashed with Argon2; logins use a 7-day HttpOnly cookie. Downloading the sample CSV needs no account. Before going public, add login rate limiting and set `COOKIE_SECURE=true`.

## Milestones

- [x] 1. Local setup, frontend–backend connection, README
- [x] 2. Settings, database connection, first migration
- [x] 3. App shell and responsive dashboard layout
- [x] 4. CSV upload, validation, preview, profiling
- [x] 5. Dashboard analytics endpoints
- [x] 6. Filters and Plotly charts
- [x] 7. Gemini insights
- [x] 8. Forecasting
- [x] 9. Authentication
- [ ] 10. Error handling, accessibility, documentation, checks
- [ ] 11. Docker and deployment
