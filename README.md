# Sweety – Blood Glucose Tracker

A private blood glucose tracker built with React, Node.js, Express, and PostgreSQL. Each account can log up to four readings per day in four fixed time slots, edit or delete their own readings, and view daily and monthly summaries.

## Features

- Account registration and login with bcrypt password hashing and a signed, HttpOnly session cookie.
- User-scoped reading access enforced on every API query.
- Four daily slots: Morning (fasting), After breakfast, After lunch, After dinner.
- Reading create, list, get-one, edit, and delete operations.
- Client and server validation with the assignment’s required messages.
- Database uniqueness for `(user_id, reading_date, slot)` and a user-row-locking trigger for the four-per-day cap.
- Daily, month-to-date, and previous-calendar-month reports with high, low, one-decimal average, count, and reading listings.
- Friendly empty states and responsive dashboard.

## Requirements

- Node.js 20+ and npm.
- A PostgreSQL 14+ server (local or hosted). Docker is optional.

The local project was verified with Docker PostgreSQL 17.12. To start the optional local database on another machine, open **Docker Desktop** from the Windows Start menu, wait until it reports that the engine is running, then run `docker compose up -d postgres`. Docker is only a local convenience; the app uses the standard `DATABASE_URL` and connects through the `pg` driver.

## Setup

Run these commands in **PowerShell** from the project folder:

```powershell
Set-Location 'C:\Users\SANJAY\Downloads\Sweety_glucose_tracker'
Copy-Item .env.example .env
notepad .env
```

In Notepad, set a private `JWT_SECRET`. For the optional Compose database, also replace `POSTGRES_PASSWORD` and use the same value in `DATABASE_URL`. For a separately installed or hosted PostgreSQL server, set `DATABASE_URL` to that server and leave Compose unused. Save `.env`, then run:

```powershell
npm.cmd install
npm.cmd run db:migrate
npm.cmd run dev
```

For databases from earlier project iterations, migration 003 renames stored `Morning fasting` slot values to `Morning (fasting)` without deleting readings or accounts.

Keep the API and Vite processes running in that terminal. In a second PowerShell window, seed the local demonstration account and sample readings:

```powershell
Set-Location 'C:\Users\SANJAY\Downloads\Sweety_glucose_tracker'
$env:SEED_NAME = 'Sweety Demo'
$env:SEED_EMAIL = 'demo@sweety.local'
$env:SEED_PASSWORD = 'SweetyDemo!2026'
npm.cmd run db:seed
Remove-Item Env:SEED_NAME, Env:SEED_EMAIL, Env:SEED_PASSWORD
```

**Local demonstration credentials only:** `demo@sweety.local` / `SweetyDemo!2026`. These are public sample credentials; do not reuse them outside a local demo. The seed creates an account if needed and adds synthetic readings into available slots for today without overwriting an existing password. Do not use synthetic readings as medical data.

Open `http://localhost:5173`; the API listens on `http://localhost:4000`. The server loads `.env` from the repository root for all workspace commands.

To start the optional Compose database after starting Docker Desktop:

```powershell
docker compose up -d postgres
npm.cmd run db:migrate
```

`.env` is ignored by Git. `.env.example` contains placeholders only. In production, use HTTPS, a private random `JWT_SECRET`, a reachable PostgreSQL database, `NODE_ENV=production`, and an exact `CLIENT_ORIGIN`.

## Test and build

```powershell
npm.cmd test
npm.cmd run build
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

No application screenshots are included. After starting the app and signing in with the local demo credentials, capture real application screens using Windows **Snipping Tool** (`Win+Shift+S`). Submission checklist:

- [ ] Login page.
- [ ] Dashboard showing seeded sample readings.
- [ ] Add reading form.
- [ ] Edit reading form with a saved value.
- [ ] Daily report with individual readings and slots.
- [ ] Month-to-date report.
- [ ] Previous calendar month report.
- [ ] (Optional) Validation error shown in the form.

Use synthetic data and keep personal credentials out of the recording.

Sweety is for tracking and does not provide medical advice. Use the interpretation and targets recommended by a qualified care team.
