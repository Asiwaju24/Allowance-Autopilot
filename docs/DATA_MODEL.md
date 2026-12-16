# Data Model

## User
- Email: unique login identifier.
- Password: Django password hash.
- Role: student or sponsor.

## Wallet
- One-to-one owner (student), weekly/monthly period, period_start, simulated_today and currency_code.

## Envelope
- Wallet, name, planned_amount (the student's expected spend per selected period, integer minor units), derived whole-number share_percent, release_rule (daily/lump).
- balance: integer minor units not yet released.
- available_today: released funds available to spend, including rollover.
- period_start_balance and period_released support cumulative integer release.
- last_released_on prevents duplicate processing.

## Transaction and ReleaseRecord
- Transaction stores envelope, type, positive integer amount, created_at, simulated_date, note, idempotency_key and request_fingerprint.
- Types: income_allocation, release, spend and override_spend.
- ReleaseRecord uniquely guards each envelope/date release.

## SponsorLink
- sponsor and student user foreign keys.
- Optional wallet foreign key, linked when the invitation is accepted or the student creates a wallet later.
- invite_code: unguessable UUID for student-only acceptance.
- status: pending, accepted or revoked.
- can_view and can_set_rules are explicit permissions; rule management requires view permission.
- accepted_at, revoked_at and created_at support the link lifecycle.
- Either party can revoke an accepted link. Sponsor access is filtered by sponsor, accepted status and permission.

## Accounting invariants

1. Students define category budgets as amounts; the backend derives allocation shares that total 100%, with the final category receiving integer rounding remainder.
2. Each release transfers money from balance to available_today and creates a ledger transaction.
3. Daily amounts accumulate; unused amounts roll over within the funding period.
4. Lump envelopes release their allocation immediately.
5. Spend reduces available_today and creates a spend or override_spend ledger entry.
6. Above-limit spend requires explicit override.
7. Every balance operation is atomic and spend requests are idempotent.
8. Release operations use simulated_today, not the server clock.
9. New income starts a new funding period; existing available funds carry forward and previous ledger entries remain.

## AI boundary

The AI service receives a short student description or the backend's computed forecast. It returns a validated envelope suggestion or plain-language wording. It never mutates wallet state or computes numeric forecasts. Invalid output, missing configuration or provider failure triggers a deterministic local fallback.
