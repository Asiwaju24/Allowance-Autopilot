# API Contract

**Status:** Core student wallet endpoints are implemented on the backend feature branch; sponsor and AI endpoints remain planned. This file is the source of truth for endpoint paths and payloads.

Base path: /api. Endpoints are called without a trailing slash. Requests and responses use JSON. Protected routes use SimpleJWT bearer access tokens. Registration and login return access and refresh tokens in JSON.

## Common conventions

- Money amounts are positive integers in the wallet currency's minor unit (kobo for NGN). Never send decimal amounts.
- Envelope percentages are whole integers and must total exactly 100.
- Dates use YYYY-MM-DD.
- Errors use { code, message, fields }, with fields allowed to be empty.
- The backend owns balances, release calculations, dates and forecasts. The client displays returned values only.
- Students can access only their own wallet and transactions.

## Authentication

### POST /api/auth/register

Request: { email, password, role } where role is student or sponsor.
Response 201: { user: { id, email, role }, access, refresh }.

### POST /api/auth/login

Request: { email, password }.
Response 200: same user/access/refresh shape as registration.

### POST /api/auth/refresh

Request: { refresh }.
Response 200: { access }.

## Wallet

### POST /api/wallet

Creates the authenticated student's wallet. Request: { period: weekly|monthly, currency: NGN }. Response 201 includes wallet ID, period, period start, simulated date, currency code, envelopes and recent transactions.

### GET /api/wallet/dashboard

Returns wallet summary, envelope balances, available-today amounts, days remaining and recent transactions. Money values are integer minor units. Returns 404 until a wallet exists.

### PUT /api/wallet/envelopes

Replaces the complete envelope plan before any income has been added. Each item has name, share_percent and release_rule (daily or lump). Names must be unique and shares must total exactly 100. Response 200 returns the saved envelopes and total share.

### POST /api/wallet/income

Request: { amount, note }. Amount is a positive integer in minor units. Allocates income according to the envelope shares and starts a new period. Response 201 returns per-envelope allocations and the updated dashboard.

## Spending and ledger

### POST /api/envelopes/{id}/spend

Request: { amount, note, override }. The request must also include an Idempotency-Key header (unique per intended spend). Repeating the same key and payload returns the original transaction without deducting again; reusing a key with a different payload is rejected. Spending above available_today is rejected unless override is true. An above-limit override creates an override_spend transaction and may make available_today negative.

### GET /api/transactions?envelope={id}

Returns up to the latest 100 ledger entries belonging to the authenticated student's wallet.

## Demo control and forecast

### POST /api/dev/advance-day

Advances simulated_today by one day and processes releases. Response 200 returns the updated dashboard.

### GET /api/wallet/forecast

Returns deterministic Python forecast values, including estimated days until each envelope is exhausted and the first envelope predicted to run out. AI does not generate or change forecast numbers.

## Planned, not yet implemented

- POST /api/ai/plan: server-side Anthropic plan suggestion with validated fallback.
- POST /api/sponsor/link, GET /api/sponsor/wallets, PUT /api/sponsor/wallets/{id}/rules: sponsor linking and permissions.
- Transaction pagination beyond the first 100 records.