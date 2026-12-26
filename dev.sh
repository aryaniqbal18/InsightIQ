#!/bin/bash
# Starts the whole app with one command. Press Control+C to stop it.
cd "$(dirname "$0")" || exit 1

# Stop servers left over from earlier runs.
for port in 8000 5173; do
  lsof -ti tcp:$port -sTCP:LISTEN 2>/dev/null | xargs kill 2>/dev/null
done
sleep 2

[ -d .venv ] || python3 -m venv .venv
source .venv/bin/activate
pip install -q -r backend/requirements-dev.txt || exit 1
(cd frontend && npm install --no-fund --no-audit) || exit 1
alembic -c backend/alembic.ini upgrade head || { echo "Database not ready. Open Postgres.app and try again."; exit 1; }

uvicorn app.main:app --reload --app-dir backend --reload-dir backend &
backend=$!
trap 'kill $backend 2>/dev/null' EXIT
cd frontend && npm run dev
