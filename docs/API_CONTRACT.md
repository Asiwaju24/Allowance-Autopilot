# API Contract

Base path: `/api`. Endpoints do not require a trailing slash. Requests and responses use JSON. Protected routes use SimpleJWT bearer access tokens. Registration and login return access and refresh tokens in JSON.

## Common rules

- Money is a positive integer in the currency's minor unit (NGN kobo, USD cents). Never send decimal amounts.
- Students submit a planned amount for each category in integer minor units. The backend derives whole-number allocation shares from those amounts; the final category absorbs rounding so shares total 100.
- Dates use `YYYY-MM-DD`.
- Errors use `{ code, message, fields? }`.
- The backend owns balances, releases, simulated dates and numeric forecasts.
- Students can access only their own wallet. Sponsors can access only accepted links with the relevant permission.
- All sponsor access is student-approved and can be revoked by either party.

## Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create student or sponsor account. Body: `{email,password,role}`. |
| POST | `/api/auth/login` | Authenticate. Body: `{email,password}`. |
| POST | `/api/auth/refresh` | Refresh access token. Body: `{refresh}`. |

Auth responses include `user: {id,email,role}`, `access` and `refresh`.

## Student wallet

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/wallet` | Create one weekly/monthly wallet. Body: `{period,currency}`. |
| GET | `/api/wallet/dashboard` | Wallet summary, planned budget total, envelope balances, days remaining and latest transactions. |
| PUT | `/api/wallet/envelopes` | Create or edit the student's category budget at any time. Body: `{envelopes:[{id?,name,planned_amount,release_rule}]}`. `planned_amount` is the student's expected spend for that category during the selected week/month, in minor units. |
| POST | `/api/wallet/income` | Add simulated allowance received. Body: `{amount,note}`; starts a new funding period and splits the actual amount in proportion to the student's planned category amounts. If actual allowance differs from the plan total, allocations scale proportionally. |
| POST | `/api/envelopes/{id}/spend` | Record spend. Body: `{amount,note,override}`; requires an `Idempotency-Key` header. |
| GET | `/api/transactions?envelope={id}` | Latest 100 ledger entries, optionally filtered. |
| POST | `/api/dev/advance-day` | Advance the simulated date by one day and process releases. |
| GET | `/api/wallet/forecast` | Deterministic arithmetic forecast; AI does not calculate numeric values. |

Budget edits affect the next allowance allocation; already released funds, current category balances and ledger history are preserved. A category with transaction history cannot be removed, but its name, planned amount and release rule can be changed.\n\nSpending above `available_today` is blocked unless `override=true`. Overrides are marked in the ledger. Repeating the same idempotency key and payload returns the original transaction; reusing it with another payload is rejected.

## AI assistance

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/ai/plan` | Body: `{description}`. Returns validated suggested envelopes, total share and provider/fallback status. Does not modify the wallet. |
| POST | `/api/ai/forecast-wording` | Uses the authenticated student's deterministic forecast and returns a calm message plus one practical suggestion. |

Anthropic is called server-side only. Configure `ANTHROPIC_API_KEY` and optionally `ANTHROPIC_MODEL`. If the key is missing, the service times out, or output fails validation, a safe local fallback is returned. AI never moves money or changes forecast numbers.

## Sponsor access

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/sponsor/link` | Sponsor invites a registered student. Body: `{student_email,can_view,can_set_rules}`. |
| GET | `/api/sponsor/invitations` | Student lists pending sponsor invitations. |
| GET | `/api/sponsor/invitations/sent` | Sponsor lists invitations awaiting a student response. |
| POST | `/api/sponsor/invitations/{invite_code}/accept` | Student accepts the invitation. Only the intended student can accept. |
| GET | `/api/sponsor/links` | Student lists accepted sponsor links and current permissions. |
| GET | `/api/sponsor/wallets` | Sponsor sees accepted wallets for which `can_view=true`. |
| PUT | `/api/sponsor/links/{link_id}/permissions` | Student controls `can_view` and `can_set_rules`. Rule management requires view permission. |
| PUT | `/api/sponsor/wallets/{wallet_id}/rules` | Sponsor with `can_set_rules=true` changes envelope `release_rule`. Body: `{envelopes:[{envelope_id,release_rule}]}`. |
| DELETE | `/api/sponsor/links/{link_id}` | Either party can decline a pending invitation or revoke an accepted link. |

Sponsors cannot spend from a student's wallet, change allocations, add income or see an unlinked wallet. A pending invitation exposes no wallet data.
