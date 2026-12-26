# Stage 1: build the website
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: the Python server, plus only the built website
FROM python:3.12-slim
WORKDIR /srv
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /web/dist frontend/dist
RUN useradd --create-home appuser
USER appuser
CMD alembic -c backend/alembic.ini upgrade head && uvicorn app.server:site --app-dir backend --host 0.0.0.0 --port ${PORT:-10000}
