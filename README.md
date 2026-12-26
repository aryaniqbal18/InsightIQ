# InsightIQ

A business intelligence web app: upload sales data, explore it on a dashboard, ask questions about it and forecast revenue.

## Features

- CSV upload with validation, column type detection and data quality counts
- Revenue, profit, order and average order value metrics, with date and category filters and Plotly charts
- Gemini answers grounded in computed totals, shown beside the figures used
- Three-month forecast, compared with a simple baseline on held-out months
- Accounts with Argon2 password hashing and private datasets

## Stack

React + Vite, FastAPI, PostgreSQL (SQLAlchemy, Alembic), Pandas, scikit-learn, Gemini API.

## Run on macOS

Needs Python 3.10+, Node.js 20.19+ or 22.12+, and Postgres.app running with a database named `insightiq_dev`.

    cp -n .env.example .env   # add GEMINI_API_KEY for AI insights
    ./dev.sh

Open http://localhost:5173. Press Control+C to stop.

## Checks

    python -m pytest backend

GitHub Actions also runs the full API flow against a temporary database, and builds the frontend.

## Deployment

`Dockerfile` builds one container serving the website and API; `render.yaml` describes the Render service, with PostgreSQL on Neon. Set `DATABASE_URL` and `GEMINI_API_KEY` in Render, never in Git. The public app limits AI questions, accounts and datasets. Use sample data only.

## Design choices and limits

- Uploaded rows are stored as JSON in PostgreSQL: simple, but files are limited to 5 MB and 50,000 rows.
- Gemini receives totals and category names, never individual rows. Its answers can still be wrong.
- The forecast is a straight-line trend. It is an estimate, and it can lose to the baseline.
- Login rate limiting is held in memory, and there is no password reset yet.
- Amounts are displayed in Indian rupees.

## Milestones

- [x] 1–9. Setup, database, layout, upload, analytics, filters and charts, AI insights, forecasting, accounts
- [x] 10. Error handling, accessibility, documentation, checks
- [x] 11. Docker and deployment
