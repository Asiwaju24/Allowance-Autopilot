# Decision Log

Record product, architecture and scope decisions here. Later instructions from the product lead take precedence and must be recorded with the date and reason.

## 2026-12-15 — Foundation

- **Stack:** Django REST Framework backend and React + Vite + Tailwind frontend; SQLite is the local database.
- **Money representation:** all amounts are integer minor units (kobo/cents); floats are prohibited for money calculations.
- **Funding periods:** wallet period is weekly or monthly; the wallet's simulated date drives release behaviour.
- **Allocation rounding:** the final envelope in each income split receives the rounding remainder so no amount is lost or created.
- **Ledger integrity:** every balance movement must create a transaction, and related writes must be atomic.
- **Daily availability:** unspent daily availability rolls over within the funding period.
- **New income:** a new income starts a new period and resets the period start, following the master prompt.
- **AI boundary:** Anthropic is called server-side only; AI may suggest a plan or wording but never controls money or forecasts.
- **Scope boundary:** no real payment rails, bank data, real customer funds, vendor QR/pay-codes, airtime/data APIs, group dues, bank linking or push notifications.
- **Initial wallet assumption:** one wallet per student for the MVP to keep the first end-to-end flow small.
- **Repository bootstrap:** the repository was empty and had no commit from which GitHub could create a feature branch. A minimal bootstrap commit was therefore required on `main`; all foundation implementation changes are on `agent/lead/project-foundation`.
- **Ledger design follow-up:** release accounting must distinguish envelope balance from available-to-spend balance before implementation; no implicit accounting convention is approved.

## Change template

### YYYY-MM-DD — Short decision
- **Decision:** what changed.
- **Reason:** why it changed.
- **Impact:** affected scope, API, data model or implementation.
