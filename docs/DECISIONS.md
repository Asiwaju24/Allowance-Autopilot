# Decision Log

## 2026-12-15 — Foundation

- Stack: Django REST Framework backend and React + Vite + Tailwind frontend; SQLite locally.
- Money: integer minor units only; no floating-point money calculations.
- Periods: weekly or monthly; simulated wallet date drives release behaviour.
- Allocation: final envelope receives rounding remainder.
- Ledger: every balance movement is transactional and recorded.
- Daily availability rolls over within the funding period.
- New income starts a new period, following the master prompt.
- AI is advisory only; it never controls balances or forecasts.
- No real payment rails, bank data, customer funds, vendor QR, airtime APIs, group dues, bank linking or push notifications.
- One wallet per student for the MVP.
- Foundation changes were merged through PR #1.

## 2026-12-16 — Core wallet accounting and API

- Two-bucket accounting: Envelope.balance is unreleased funds; available_today is released funds available to spend. A release transfers funds between buckets and creates a release transaction; it is not new money.
- A unique envelope/date release record guards against duplicate releases. When new income starts a period on the same simulated date, only the guard records are reset; permanent transaction history remains.
- Daily releases use cumulative integer targets based on period-start allocation; the final day releases the remainder.
- Authentication returns SimpleJWT access and refresh tokens in JSON; protected routes accept bearer access tokens.\n- Spend requests require an Idempotency-Key header. The key and a request fingerprint are persisted on the transaction so retries cannot deduct funds twice.
- Core student auth, wallet setup, envelope plan, income allocation, release, simulated-day advancement, spend/override, ledger and deterministic forecast are the priority. Sponsor and AI extras are deferred until the core is verified.