# Sweety – Blood Glucose Tracker

A private blood glucose tracker built with React, Node.js, Express, and PostgreSQL. Each account can log up to four readings per day in four fixed time slots, edit or delete their own readings, and view daily and monthly summaries.

## Features

- Account registration and login with bcrypt password hashing and a signed, HttpOnly session cookie.
- User-scoped reading access enforced on every API query.
- Four daily slots: Morning fasting, After breakfast, After lunch, After dinner.
- Reading create, list, get-one, edit, and delete operations.
- Client and server validation with the assignment’s required messages.
- Database uniqueness for `(user_id, reading_date, slot)` and a user-row-locking trigger for the four-per-day cap.
- Daily, month-to-date, and previous-calendar-month reports with high, low, one-decimal average, count, and reading listings.
- Friendly empty states and responsive dashboard.

## Requirements

- Node.js 20+ and npm.
- A PostgreSQL 14+ server (local or hosted). Docker is optional.

PostgreSQL was not installed and no server was listening on port 5432 when this project was audited. Docker CLI was present, but Docker Engine was not running. To use Docker Desktop locally, open **Docker Desktop** from the Windows Start menu, wait until it reports that the engine is running, then run `docker compose up -d postgres`. Docker is only a local convenience; the app uses the standard `DATABASE_URL` and works with any reachable PostgreSQL server.

## Setup

1. Copy `.env.example` to `.env` in the repository root. The example values are placeholders; replace `POSTGRES_PASSWORD` and make its password match in `DATABASE_URL` if you use the optional Compose service.
2. Set `DATABASE_URL` to your PostgreSQL connection string.
3. Generate a private signing key and set `JWT_SECRET` to its output. For example, in PowerShell: `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
4. Install packages: `npm install`.
5. Apply migrations: `npm run db:migrate`.
6. Start the API and frontend: `npm run dev`.
7. Open `http://localhost:5173` and register an account. The API listens on `http://localhost:4000`.

`.env` is ignored by Git. `.env.example` contains placeholders only. In production, use HTTPS, a private random `JWT_SECRET`, a reachable PostgreSQL database, `NODE_ENV=production`, and an exact `CLIENT_ORIGIN`.

## Seed sample data

After migrations, set `SEED_NAME`, `SEED_EMAIL`, and `SEED_PASSWORD` in the process environment, then run `npm run db:seed`. The seed creates an account if needed and adds synthetic readings into any available slots for today. It does not overwrite an existing account password. Do not use synthetic sample readings as medical data.

## Test and build

```sh
npm test
npm run build
```

Backend tests include API/domain checks with an isolated in-memory store and a PostgreSQL integration suite using PGlite, an embedded PostgreSQL 19 engine. The integration suite starts a temporary PostgreSQL wire-protocol server, runs the real migration runner, and exercises the `pg` repository, seed logic, database constraints, ownership filters, concurrent requests, and reports against the running database. This verifies PostgreSQL behavior without Docker or a separately installed server. PGlite serializes work through an embedded engine; it is not a substitute for deployment testing against the actual PostgreSQL service/version you will use.

## API

All reading and report routes require the signed `sweety_session` HttpOnly cookie. Browser write requests must use the configured frontend origin.

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create account from `name`, `email`, and `password`. |
| `POST` | `/api/auth/login` | Sign in with `email` and `password`. |
| `POST` | `/api/auth/logout` | Clear the session cookie. |
| `GET` | `/api/auth/me` | Get the current account. |
| `GET` | `/api/readings` | List the authenticated user’s readings. |
| `POST` | `/api/readings` | Add `{ "date": "YYYY-MM-DD", "slot": "After lunch", "value": 120 }`. |
| `GET` | `/api/readings/:id` | Read one owned entry. |
| `PUT` | `/api/readings/:id` | Edit an owned entry using the same fields as create. |
| `DELETE` | `/api/readings/:id` | Delete an owned entry. |
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | Daily stats and individual slots. Date defaults to today. |
| `GET` | `/api/reports/month-to-date` | Stats and readings from the first of this month through today. |
| `GET` | `/api/reports/previous-month` | Stats and readings for the previous complete calendar month. |
| `GET` | `/api/health` | API/database connectivity check. |

The required validation copy is used for missing values, the 40–600 mg/dL range, duplicate slots, the four-reading cap, and future dates. If a fifth reading uses an already-used slot, the daily-cap message takes precedence; duplicate-slot validation is returned before the daily cap is reached.

## Project layout

```text
client/src/App.jsx                 React account flow, tracker, reports, CRUD
client/src/validation.js           Frontend rules and required copy
client/src/styles.css              Responsive dashboard and account styling
server/src/app.js                  Express app factory
server/src/auth.js                 Signed session cookie and auth middleware
server/src/store.js                PostgreSQL persistence and locked mutations
server/src/routes/                 Account, reading, and report endpoints
server/db/migrations/              Versioned PostgreSQL schema
server/src/seed.js                 Synthetic development seed command
server/src/seed-data.js            Idempotent seed account and readings logic
server/test/                       Backend API tests and memory store
REQUIREMENTS_AUDIT.md              Requirement-by-requirement audit
```

## Screenshots / recording

For a submission capture, start PostgreSQL, run migrations, register a demo account, and add readings for all four slots. Open the dashboard at desktop width and capture the daily report, then capture Month to date and Previous month. Also capture the empty daily view before adding a reading and the registration form. On Windows, use **Snipping Tool** (`Win+Shift+S`) for screenshots or **Xbox Game Bar** (`Win+Alt+R`) for a short walkthrough. Use synthetic data and keep personal credentials out of the recording.

Sweety is for tracking and does not provide medical advice. Use the interpretation and targets recommended by a qualified care team.
