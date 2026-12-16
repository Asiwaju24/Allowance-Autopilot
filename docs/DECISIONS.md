# Decision Log

## 2026-12-15 — Foundation
- Stack: Django REST Framework backend and React + Vite + Tailwind frontend; SQLite locally.
- Money is stored as integer minor units; no floating-point money calculations.
- Weekly/monthly periods use a wallet-controlled simulated date.
- Final envelope receives allocation rounding remainder.
- Every balance movement is atomic and recorded in the ledger.
- Daily availability rolls over within a funding period.
- New income starts a new period, following the master prompt.
- AI is advisory only; it never controls balances or numeric forecasts.
- All balances are simulated; no real payment rails, bank data, vendor QR, airtime APIs, group dues, bank linking or push notifications.
- One wallet per student.

## 2026-12-16 — Core wallet accounting
- Two-bucket accounting: `Envelope.balance` is unreleased funds; `available_today` is released funds available to spend. A release transfers funds between buckets and creates a release transaction; it is not new money.
- A unique envelope/date release record guards against duplicate releases. Starting a new income period clears only release guard records; permanent transaction history remains.
- Daily releases use cumulative integer targets based on period-start allocation; the final day releases the remainder.
- JWT access and refresh tokens are returned in JSON; protected routes accept bearer access tokens.
- Spend requests require an `Idempotency-Key` and persist a payload fingerprint to prevent duplicate deductions.
- Render deployment uses managed PostgreSQL via `DATABASE_URL`; SQLite remains the local default.
- The Render API startup command runs migrations against the Render database before Gunicorn starts. Local migrations do not modify the remote database.
- Render serves the React app as a static site and Django static assets through WhiteNoise. The API exposes a health-check endpoint.
- The first successful API deploy seeds synthetic demo accounts using Render's initial deploy hook. Demo seeding is not repeated on every restart.
- Render's free PostgreSQL database is selected only for the short hackathon demo; it is not durable production storage.


## 2026-12-17 — Student-owned amount-based budgets
- The student defines the expense categories and enters the amount they expect to spend in each category for their selected weekly or monthly period. Preset categories are examples only; they are not mandatory allocations.
- The backend derives proportional allocation shares from the student's planned amounts. If an actual allowance differs from the plan total, the received amount is split proportionally; integer rounding remainder goes to the final category.
- Students may revise category names, planned amounts and release rules after onboarding. A revised plan applies to the next allowance added; already allocated balances and ledger history are preserved rather than silently redistributed.
- A category with transaction history cannot be deleted because that would destroy its ledger relationship. It can be renamed and its future planned amount adjusted.
