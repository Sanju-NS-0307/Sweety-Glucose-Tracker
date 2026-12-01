# Sweety · Blood Glucose Tracker

A small full stack tracker for recording blood glucose measurements, seeing recent check-ins, and reviewing average and in-range values over time.

## Stack

- React 18 and Vite for the dashboard
- Node.js and Express for the JSON API
- PostgreSQL for persistent readings

## Prerequisites

- Node.js 20 or newer and npm
- Docker Desktop (recommended for local PostgreSQL), or a PostgreSQL server you manage

PostgreSQL is not installed or running on the machine used to create this project. Docker Compose is provided to start a local database without installing PostgreSQL directly.

## Start locally

1. Copy `.env.example` to `.env` in the project root. The example values are for local development only; use your own credentials for a hosted database.
2. Start PostgreSQL: `docker compose up -d postgres`.
3. Install dependencies: `npm install`.
4. Create the table: `npm --workspace server run db:migrate`.
5. Start the API and web app: `npm run dev`.
6. Open `http://localhost:5173`. The API is at `http://localhost:4000` and exposes `GET /api/health`.

If you already have PostgreSQL, set `DATABASE_URL` in `.env` and skip the Docker step. Keep `.env` out of version control; `.gitignore` excludes it.

## API

- `GET /api/readings?limit=50` lists recent readings (maximum 200).
- `POST /api/readings` creates a reading. JSON fields: `value` (20–600 mg/dL), `context` (`fasting`, `before_meal`, `after_meal`, `bedtime`, or `other`), optional `notes` (up to 500 characters), and optional ISO `measuredAt`.
- `DELETE /api/readings/:id` removes a reading.
- `GET /api/health` checks API and database connectivity.

The entry validation and database constraints use a broad technical range to catch input mistakes. They do not define a personal treatment target. Use the target range provided by your care team.

## Project layout

```text
client/                    React dashboard and entry dialog
  src/App.jsx              Dashboard, charts, reading history
  src/styles.css           Responsive visual system
server/                    Express API and PostgreSQL access
  src/routes/readings.js   Reading endpoints and validation
  src/migrate.js           Local migration runner
  db/migrations/           Versioned SQL schema changes
docker-compose.yml         Local PostgreSQL service
```

## Current scope

This starter implements a single personal tracker without accounts or multi-user isolation. Add authentication and user-scoped database access before deploying it for multiple people or storing real patient data. It is a tracking aid and does not provide medical advice.
