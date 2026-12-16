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

## 2026-12-17 — Sponsor and AI integration
- Sponsor access is invitation-based. A sponsor invites a registered student; only that student can accept.
- Students control view and set-rules permissions and can revoke an accepted link. Either party can revoke access.
- Sponsor rule management is limited to switching an existing envelope between daily and lump release; sponsors cannot spend, add income or alter allocation percentages.
- Anthropic is called from Django only. Model output is parsed and schema-validated; missing key, invalid output and provider failure use deterministic fallback templates.
- AI plan suggestions never write to the wallet automatically. The student reviews and applies a suggestion before income is added.
- Numeric forecasts remain deterministic Python calculations. AI only supplies calm explanatory wording.
