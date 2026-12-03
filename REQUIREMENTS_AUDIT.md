# Sweety assignment requirements audit

**Project:** `Sweety – Blood Glucose Tracker (MERN + PostgreSQL)`  
**Audit point:** Final verification on 2026-12-02
**Repository:** `dd0cde0` (`feat: build Sweety glucose tracker starter`), clean working tree

The assignment details visible in the conversation require the behaviors below. The four slot names include Morning (fasting), After breakfast, After lunch, and After dinner; reports include daily, month-to-date, and previous-month views. This audit records the starter state; no PostgreSQL server was available at audit time, and no tests or build had been run.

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
| Exactly four permitted slots: Morning (fasting), After breakfast, After lunch, After dinner | FAIL | Existing contexts have five different values. |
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

The historical inventory and requirement table above record the starter commit and are retained as baseline history. Current statuses below reflect verification against the available assignment requirements and implementation. Tests previously run with Node.js `v26.13.0`, npm `11.16.0`, backend `node --test`, and frontend Vitest `5.1.2`; this project verification additionally ran against Docker PostgreSQL `17.12`. The embedded integration dependency is `@electric-sql/pglite` `0.6.1`; it runs actual PostgreSQL `19.0` compiled to WebAssembly, not a SQL emulator, behind a temporary PostgreSQL wire-protocol server. It runs the real migration runner and production `pg` repository. PGlite serializes embedded work and is not equivalent to testing a separately installed target server.

| Requirement | Current status | Verification evidence / remaining limit |
| --- | --- | --- |
| React dashboard and Express API | PASS | Frontend production build passed; backend HTTP tests passed. |
| PostgreSQL schema/migrations and persisted reads | PASS | The actual migration runner completed against Docker PostgreSQL `17.12`; migrations, constraints, and trigger were verified. Stage 1 migration 003 converted old-format slot values without changing account/reading counts or reading value/ID aggregates; its old-schema fixture also passes in PGlite. |
| Standard PostgreSQL server compatibility | PASS | PostgreSQL `17.12` is a standard PostgreSQL server; migrations, seed, Express `pg` connection, and live API smoke checks all succeeded against it. Compatibility with other major versions was not tested. |
| Registration with name, email, password; login/logout | PASS | API tests cover registration, duplicate email, login success/failure, and logout. |
| bcrypt password hashing | PASS | Registration test checks bcrypt hash format and verifies the password against the stored hash. |
| Secure authentication | PASS | API tests verify signed HttpOnly/SameSite cookies and unauthorized access responses. Auth uses a seven-day signed JWT cookie, password hashing, request-origin checks, rate limits, Helmet, and a required 32-byte minimum JWT secret. |
| Strict user-specific data isolation | PASS | Both in-memory API tests and the PGlite PostgreSQL integration test prove one account cannot list/read another account’s rows; edit/delete routes use the same owner-filtered repository methods. |
| Reading create/list/get/edit/delete and date/slot/value fields | PASS | Backend CRUD API test covers create, list, get-one, edit, and delete. Ownership test covers foreign IDs. |
| Exactly four permitted time slots | PASS | Frontend, backend, seed and PostgreSQL constraint use `Morning (fasting)`, After breakfast, After lunch and After dinner. Migration `003_rename_morning_fasting_slot.sql` converts old stored values. |
| Missing value and 40–600 validation with exact messages | PASS | Backend API tests and frontend unit tests cover missing, out-of-range, decimal, and boundary values. |
| Duplicate slot with exact message | PASS | Backend API and frontend UI tests cover the required After lunch message. |
| Four readings/day with exact message | PASS | Backend API concurrency tests confirm four successes and reject the rest; the PGlite API integration test also sends parallel requests through `pg` and verifies the database count remains four. The trigger checks direct SQL writes too. |
| Future-date rule with exact message | PASS | Backend API and frontend unit tests cover future dates. |
| All five rules on frontend and backend | PASS | Backend API tests cover missing, range, duplicate, daily count, and future; frontend unit/component tests cover each. |
| Database duplicate protection and daily concurrency guard | PASS | The applied PGlite migration enforces user/date/slot uniqueness, value checks, and the trigger’s four-per-day rule; tests exercise SQL violations and concurrent API requests. |
| Daily, month-to-date, previous-month reports and calculations | PASS | In-memory route tests cover all periods and empty/year-boundary cases. PGlite integration also verifies PostgreSQL aggregate calculations, daily slots, month-to-date, and previous-month periods across a year boundary. |
| Friendly empty states | PASS | Frontend test loads the authenticated dashboard and verifies the empty daily report state and guidance. |
| Seed script | PASS | PGlite integration test runs the shared seed logic against PostgreSQL, checks four sample slots, and confirms reruns do not overwrite the account password. The CLI wrapper also reads credentials only from environment variables. |
| README, `.env.example`, migrations, tests, screenshot checklist | PASS | Windows PowerShell install/run/test/build and seed commands, public local-only demo credentials, Docker optional setup, and real screenshot checklist are documented. `.env` is ignored and no secrets are tracked. |
| Docker Compose and environment template | PASS | `docker compose --env-file .env config --quiet` succeeded. It defines PostgreSQL 17 Alpine; `.env` uses newly generated local-only values and is ignored/untracked. The `desktop-linux` Engine is running. |
| Backend tests and frontend tests | PASS | 19 backend tests, including PostgreSQL integration and old-label migration coverage, and 10 frontend tests passed. |
| Production build | PASS | `npm run build` completed successfully. |
| Dependency vulnerability audit | PARTIAL | A previous audit result reported zero vulnerabilities; the current `npm.cmd audit` could not reach the npm advisory endpoint in this environment, so that result could not be freshly verified. |
| Live API/database smoke test and applied constraints | PASS | The Express process connected to Docker PostgreSQL `17.12`; 20 live HTTP smoke assertions passed for health, auth, CRUD, validation, duplicate slots, the four-per-day cap, ownership isolation, daily/month-to-date/previous-month reports, empty report, and logout. Database inspection confirmed both migrations, unique constraint, trigger, and four seeded demo rows. |
| Real browser flow, console, and screenshots | PARTIAL | Chrome is installed, but no browser automation CLI or connected browser control is available. Component tests use jsdom and are not browser verification. No real browser screenshots or console capture were produced; Vite is running at `http://localhost:5173` for manual capture. |
| PostgreSQL availability | PASS | Docker Engine `28.3.2` on `desktop-linux` runs the Compose PostgreSQL `17.12` container healthy and listening on host port `5432`. |

The remaining submission work is to capture genuine screenshots manually because browser automation is unavailable. The Compose database, Express API, and Vite frontend are currently running locally; `.env` is ignored and was not committed. Other PostgreSQL major versions and production deployment are outside this verification run.

## Live PostgreSQL verification record (2026-12-02)

Commands executed from the project root:

```powershell
docker --context desktop-linux version
Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue
docker --context desktop-linux compose --env-file .env config --quiet
docker --context desktop-linux compose --env-file .env up -d postgres
npm.cmd run db:migrate
$env:SEED_NAME='Sweety Demo'; $env:SEED_EMAIL='demo@sweety.local'; $env:SEED_PASSWORD='SweetyDemo!2026'; npm.cmd run db:seed
npm.cmd start
```

The `.env` file was created from `.env.example` with fresh values generated using Node `crypto.randomBytes`; values were not printed. Before Compose startup, port 5432 had no listener. Compose then started only `postgres`. `docker inspect` reported `running healthy`; PostgreSQL reported version `17.12`. Migrations printed `Database migrations are up to date.`; the seed printed `Seed account ready: demo@sweety.local. Sample readings are synthetic.` Database inspection found both migration records, the `(user_id, reading_date, slot)` unique constraint, the daily-limit trigger, and four demo readings.

`npm.cmd start` served Express on port 4000. A PowerShell here-string piped to `node --input-type=module` ran 20 live HTTP assertions against that server and PostgreSQL; all 20 passed. Coverage: health/database connection, unauthenticated rejection, seeded-account login, registration/login/logout, all five backend validation rules, reading get/edit/delete, duplicate slot, daily cap, all three report calculations including prior-month boundary and an empty day, and isolation of list/read/edit/delete across two users. Temporary smoke-test accounts were deleted afterward. Vite was started with `npm.cmd run dev:client` and served the frontend and `/api/health` proxy on port 5173. Browser interactions and screenshots were not automated.

## Stage 1 slot-label correction (2026-12-03)

The canonical UI/API/database slot is `Morning (fasting)`. Migration `003_rename_morning_fasting_slot.sql` drops and recreates the slot check constraint around an in-place `UPDATE`; it changes only the stored slot string, not accounts, reading IDs, dates, or values. Before applying it on PostgreSQL `17.12`, the existing database had 2 accounts, 6 readings, 2 old-label readings, and 4 other-slot readings. Afterwards it still had 2 accounts and 6 readings, with 0 old-label rows and 2 corrected-label rows; aggregate reading value, reading-ID sum, and user-ID sum were unchanged. The live API created the corrected slot, rejected a same-date duplicate with the existing exact message, rejected the obsolete API label, and removed the temporary test row.

After this change `npm.cmd test` passed 19 backend tests and 10 frontend tests. The production build passed with its output redirected to a temporary directory and removed after verification.
