# API Contract

**Status:** Initial contract for the hackathon MVP. This file is the source of truth for endpoint paths and payloads. Any shape change must be recorded here and called out to the product lead.

Base path: `/api`. JSON request and response bodies unless stated otherwise. Authenticated routes use a SimpleJWT bearer access token.

## Common conventions

- Money amounts are positive integers in the wallet currency's minor unit (for example, kobo for NGN). Never send decimal amounts.
- Percentages are numeric whole percentages; the complete envelope plan must total exactly 100.
- Dates use ISO 8601 date strings (`YYYY-MM-DD`).
- Errors use `{ "code": "string", "message": "plain-language message", "fields": {} }`; `fields` is optional.
- The backend owns balances, release calculations, dates and forecasts. The client displays returned values only.

## Authentication

### POST `/api/auth/register`
Creates a student or sponsor account.
Request: `{ "email": "student@example.test", "password": "example-password", "role": "student" }`
Response `201`: `{ "user": { "id": 1, "email": "student@example.test", "role": "student" }, "access": "jwt-access-token", "refresh": "jwt-refresh-token" }`

### POST `/api/auth/login`
Request: `{ "email": "student@example.test", "password": "example-password" }`
Response `200`: same user/access/refresh shape as registration.

### POST `/api/auth/refresh`
Request: `{ "refresh": "jwt-refresh-token" }`
Response `200`: `{ "access": "new-jwt-access-token" }`.

## Wallet

### POST `/api/wallet`
Creates the authenticated student's wallet.
Request: `{ "period": "weekly", "currency": "NGN" }`
Response `201`: created wallet including ID, period, period start, simulated date and currency code.

### GET `/api/wallet/dashboard`
Returns wallet summary, envelope balances, available-today amounts, days remaining and recent transactions. Money is represented as integer minor-unit values.

### PUT `/api/wallet/envelopes`
Replaces the complete envelope plan. The backend validates non-negative shares and a total of exactly 100.
Request:
```json
{
  "envelopes": [
    { "name": "Feeding", "share_percent": 40, "release_rule": "daily" },
    { "name": "Transport", "share_percent": 25, "release_rule": "daily" },
    { "name": "Data/Airtime", "share_percent": 15, "release_rule": "lump" },
    { "name": "Books", "share_percent": 10, "release_rule": "lump" },
    { "name": "Misc", "share_percent": 10, "release_rule": "daily" }
  ]
}
```
Response `200`: saved envelope list and validated total share of 100.

### POST `/api/wallet/income`
Allocates income across the current envelope plan and starts a new period, following the master prompt.
Request: `{ "amount": 125000, "note": "Allowance" }`
Response `201`: allocation transactions and updated dashboard summary.

## Envelope spending and ledger

### POST `/api/envelopes/{id}/spend`
Request: `{ "amount": 2500, "note": "Lunch", "override": false }`
Response `201`: spend transaction and updated envelope availability. Reject spending above `available_today` unless `override` is explicitly true; an override creates a flagged `override_spend` transaction.

### GET `/api/transactions?envelope={id}`
Returns the authenticated student's ledger entries. Students must never see another student's transactions. Sponsor access is limited to linked wallets and granted permissions.

## Demo control and forecast

### POST `/api/dev/advance-day`
Demo-only control. Advances `simulated_today` by one day and runs the release operation.
Response `200`: new simulated date and updated dashboard summary.

### GET `/api/wallet/forecast`
Returns deterministic Python forecast values, including the predicted first envelope to run out and simulated date. AI wording is separate and cannot alter forecast numbers.

## AI helper

### POST `/api/ai/plan`
Request: `{ "description": "I receive a monthly allowance and spend most on meals and transport." }`
Response `200`: proposed envelope plan validated by the server. Return a safe default if model output is invalid or unavailable.

## Sponsor

### POST `/api/sponsor/link`
Creates a sponsor-to-wallet link through a validated linking flow. The invitation token lifecycle will be specified with sponsor implementation.

### GET `/api/sponsor/wallets`
Returns only wallets linked to the authenticated sponsor, with view permissions.

### PUT `/api/sponsor/wallets/{id}/rules`
Updates only rules permitted by the link. A sponsor without `set rules` permission receives a permission error.

## Contract details to finalize before dependent UI integration

- Transaction pagination format.
- Sponsor invitation token lifecycle.
- Whether JWT access/refresh tokens are returned in JSON or set as cookies. The first auth implementation must choose one approach and update this contract before frontend auth is wired.
