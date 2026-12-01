# Sweety assignment requirements audit

**Project:** `Sweety – Blood Glucose Tracker (MERN + PostgreSQL)`  
**Audit point:** Before the corrective implementation  
**Repository:** `dd0cde0` (`feat: build Sweety glucose tracker starter`), clean working tree

The assignment details visible in the conversation require the behaviors below. The four slot names and report views are also reflected in the titled public assignment summary: [Morning fasting, After breakfast, After lunch, After dinner; daily, month-to-date, and previous-month reports](https://devpost.com/software/sweety-blood-glucose-tracker). This audit records the starter state; no PostgreSQL server was available at audit time, and no tests or build had been run.

## Existing project inventory

| Area | Existing files and behavior |
| --- | --- |
| Frontend | `client/src/App.jsx` is a single React dashboard with a glucose summary, recent-reading list, SVG trend chart, and add-reading modal. `client/src/styles.css` provides responsive styling. The UI has no account flow, no date/slot model, and no edit action. |
| Backend | `server/src/index.js` starts Express, configures Helmet/CORS/JSON handling, health route, and mounts the readings router. `server/src/db.js` creates a `pg` pool. |
| API | `server/src/routes/readings.js` has `GET /api/readings`, `POST /api/readings`, and `DELETE /api/readings/:id`. It has no authentication, ownership filter, edit/get-one endpoint, or reports. |
| Schema | `server/db/migrations/001_create_glucose_readings.sql` has one unowned readings table with a `measured_at` timestamp and a five-value context enum. It has no user table, slot/date uniqueness, or daily limit guard. |
| Validation | Server only validates the prior 20–600 integer range, context, notes length, and parseable timestamp. Client relies mostly on HTML input constraints. None of the five required messages/rules is implemented. |
| Environment | `.env.example` only documents `PORT`, `DATABASE_URL`, and `CLIENT_ORIGIN`. `.gitignore` excludes `.env*` except `.env.example`. |
| Tests and seed | No test files, test scripts, or seed script exist. |
| Documentation | `README.md` describes the starter scope and local setup; it explicitly says there is no auth or multi-user isolation. |
| Git | Repository initialized on `master`; the only commit is `dd0cde0`; the working tree was clean. No remote was configured. |
| Database availability | `psql`, `postgres`, `pg_ctl`, PostgreSQL service, and a listener on port 5432 were not found. Docker CLI exists, but Docker Engine was not available. Database migrations and database-backed tests have not been run. |

## Requirement-by-requirement status before implementation

`PASS` means the requirement was implemented and verified. `PARTIAL` means some relevant code exists but is incomplete or not verified. `FAIL` means the feature is absent or clearly incorrect.

| Requirement | Status | Evidence / gap |
| --- | --- | --- |
| React frontend with a glucose dashboard | PARTIAL | Dashboard exists in `client/src/App.jsx`; it is not wired to authenticated per-user data and has not been built or run. |
| Node.js and Express API | PARTIAL | Express app exists in `server/src/index.js`; required authenticated routes are absent and runtime has not been exercised. |
| PostgreSQL persistence and schema/migrations | PARTIAL | One initial migration and `pg` pool exist; schema is not user scoped and no database is available to apply it. |
| Registration with name, email, and password | FAIL | No auth routes or account UI. |
| Login and logout | FAIL | No login/session flow. |
| bcrypt password hashing | FAIL | No user records or password hashing. |
| Secure authentication | FAIL | API is public; no token/session middleware. |
| Strict user-specific data isolation | FAIL | Reading SQL neither stores nor filters by user. |
| Reading create, list, read-one, edit, and delete | FAIL | List/create/delete exist; get-one and edit are missing; ownership is absent. |
| Reading date, permitted slot, and glucose value fields | FAIL | Existing model has timestamp/context/value instead of required date/slot/value. |
| Exactly four permitted slots: Morning fasting, After breakfast, After lunch, After dinner | FAIL | Existing contexts have five different values. |
| Missing glucose message: `Please enter a glucose value.` | FAIL | No matching required validation. |
| Range rule 40–600 with exact message | FAIL | Existing rule is 20–600 and message differs. |
| Same user/date/slot duplicate rule with exact message | FAIL | No uniqueness check or database constraint. |
| Four readings per user/date with exact message | FAIL | No daily count limit. |
| Future date rule with exact message | FAIL | No future-date validation. |
| Required validations run on frontend and backend | FAIL | Required rules absent on both layers. |
| Database duplicate protection | FAIL | No unique `(user_id, date, slot)` constraint. |
| Safe concurrent handling of four-reading limit | FAIL | No transaction/locking/trigger. |
| Daily report with high, low, one-decimal average, count, readings, and slots | FAIL | No report endpoint or daily report UI. |
| Month-to-date report | FAIL | No report endpoint or UI. |
| Previous calendar month report across month/year boundaries | FAIL | No report endpoint or UI. |
| Friendly empty states | PARTIAL | Dashboard has empty-reading copy; report-specific empty states are absent and existing UI is unverified. |
| Seed script | FAIL | None exists. |
| Meaningful backend and frontend tests | FAIL | None exist. |
| README, `.env.example`, schema/migrations | PARTIAL | All exist, but must be updated for auth, slots, reports, test/seed workflow, and security configuration. |
| Screenshots or recording instructions | FAIL | None exist. |
| Quality-gate build, tests, API, DB, auth/ownership, reports, console/logs | FAIL | Not run; no local database engine is available. |

## Current status after implementation

Tests run with Node.js `v26.13.0`, npm `11.16.0`, backend `node --test`, and frontend Vitest `5.1.2`. `npm test` passed 17 backend tests and 10 frontend tests. `npm run build` passed. `npm audit` reported zero vulnerabilities after updating Vitest. Backend HTTP tests inject an in-memory store; they verify route, auth, ownership, validation, and report behavior but do not execute PostgreSQL queries. No PostgreSQL service was available to apply the migrations or run live database integration tests.

| Requirement | Current status | Verification evidence / remaining limit |
| --- | --- | --- |
| React dashboard and Express API | PASS | Frontend production build passed; backend HTTP tests passed. |
| PostgreSQL schema/migrations and persisted reads | PARTIAL | Migration runner and SQL are implemented. Source test checks uniqueness/value/daily-trigger declarations. No running PostgreSQL server was available, so SQL has not been applied or executed. |
| Registration with name, email, password; login/logout | PASS | API tests cover registration, duplicate email, login success/failure, and logout. |
| bcrypt password hashing | PASS | Registration test checks bcrypt hash format and verifies the password against the stored hash. |
| Secure authentication | PASS | API tests verify signed HttpOnly/SameSite cookies and unauthorized access responses. Auth uses a seven-day signed JWT cookie, password hashing, request-origin checks, rate limits, Helmet, and a required 32-byte minimum JWT secret. |
| Strict user-specific data isolation | PARTIAL | HTTP tests prove user B cannot list/read/edit/delete user A’s rows. PostgreSQL repository queries include the owner filter, but those SQL queries were not run against PostgreSQL. |
| Reading create/list/get/edit/delete and date/slot/value fields | PASS | Backend CRUD API test covers create, list, get-one, edit, and delete. Ownership test covers foreign IDs. |
| Exactly four permitted time slots | PASS | Backend and frontend tests assert the exact four-slot allowlist. |
| Missing value and 40–600 validation with exact messages | PASS | Backend API tests and frontend unit tests cover missing, out-of-range, decimal, and boundary values. |
| Duplicate slot with exact message | PASS | Backend API and frontend UI tests cover the required After lunch message. |
| Four readings/day with exact message | PASS | Backend API test sends concurrent requests and confirms exactly four successes; frontend test covers the cap. These use the in-memory test store, not PostgreSQL locking. |
| Future-date rule with exact message | PASS | Backend API and frontend unit tests cover future dates. |
| All five rules on frontend and backend | PASS | Backend API tests cover missing, range, duplicate, daily count, and future; frontend unit/component tests cover each. |
| Database duplicate protection and daily concurrency guard | PARTIAL | SQL declares a unique user/date/slot constraint and a trigger that locks the owner row and enforces four rows. The migration source was inspected/tested; a real database has not validated it. |
| Daily, month-to-date, previous-month reports and calculations | PARTIAL | API tests cover all three report responses, highest/lowest/average/count, slots, empty results, and January/year boundaries using an in-memory store. PostgreSQL aggregate queries remain unexecuted. |
| Friendly empty states | PASS | Frontend test loads the authenticated dashboard and verifies the empty daily report state and guidance. |
| Seed script | PARTIAL | Environment-configured synthetic seed script exists; not run because no PostgreSQL server is available. |
| README, `.env.example`, migrations, tests, screenshot/recording instructions | PASS | Files and instructions are present. `.env` is ignored and no real credentials are committed. |
| Backend tests and frontend tests | PASS | 17 backend tests and 10 frontend tests passed. |
| Production build | PASS | `npm run build` completed successfully. |
| Live API/database smoke test and applied constraints | PARTIAL | API endpoints are exercised by Supertest with the in-memory store. Live `pg` queries, migrations, and database constraints remain unverified. |
| Browser console/backend live logs | PARTIAL | Backend errors are covered by HTTP tests, but no browser automation CLI/session is installed, and no live database-backed server was started. |
| PostgreSQL availability | FAIL | No `psql`, `postgres`, or `pg_ctl`; no PostgreSQL Windows service or listener on port 5432. Docker Desktop is installed, but its service is stopped. |

No item is marked `PASS` for live PostgreSQL behavior. To complete the remaining database verification, start a PostgreSQL server (Docker Desktop is optional), copy `.env.example` to `.env`, configure `DATABASE_URL` and `JWT_SECRET`, run `npm run db:migrate`, then exercise the database-backed API and seed command.
