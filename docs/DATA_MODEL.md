# Data Model

## User
- id: primary key.
- email: unique email-based login identifier.
- password: Django password hash.
- role: student or sponsor.

## Wallet
- owner: one-to-one student user.
- period: weekly or monthly.
- period_start: current funding-period start date.
- simulated_today: wallet-controlled date for release operations.
- currency_code: display currency, such as NGN.

Initial assumption: one wallet per student.

## Envelope
- wallet: owning wallet.
- name: unique within the wallet.
- share_percent: whole-number share in the complete plan.
- release_rule: lump or daily.
- balance: integer minor units not yet released.
- available_today: released funds available to spend, including rollover.
- period_start_balance: unreleased allocation used for the current release schedule.
- period_released: amount released in the current period.
- last_released_on: date of the last processed release.

## Transaction
- envelope: affected envelope.
- type: income_allocation, release, spend or override_spend.
- amount: positive integer minor units; type determines accounting effect.
- created_at and simulated_date: real timestamp and wallet-controlled event date.
- note: optional context.\n- idempotency_key and request_fingerprint: prevent duplicate spend requests and reject reuse with a different payload.

## ReleaseRecord
- envelope and simulated_date: unique pair guarding against duplicate daily releases.
- amount: released amount; zero is valid when integer division produces no release.

## Two-bucket accounting convention

Each envelope has two buckets: balance is allocated money not yet released; available_today is released money that can be spent, including rollover. A release transfers money from balance to available_today and creates a release transaction. It does not create or destroy money. A spend reduces available_today and creates a spend or override_spend transaction.

For each envelope:
- Unreleased balance = income_allocation total minus release total.
- Available balance = release total minus spend total minus override_spend total.
- Total remaining = unreleased balance plus available balance.

All money is integer minor units. Related balance and ledger writes run atomically.

## Money and release invariants

1. Allocation shares total 100%; the final envelope absorbs integer rounding remainder.
2. Every balance movement has a matching transaction and is atomic.
3. A release for the same envelope and simulated date happens only once in a funding period.
4. Daily availability accumulates; unused funds roll over within the period.
5. Spending above available_today requires an explicit override and is flagged.
6. Release logic uses simulated_today, never the server clock.
7. Lump envelopes release their full allocation immediately.
8. Daily envelopes release cumulative integer portions of the period-start allocation; the final day absorbs the remainder.
9. New income starts a new period and recalculates the release schedule. Existing available funds carry forward; prior transactions remain in the ledger.

## Planned sponsor extension

SponsorLink will contain sponsor, wallet and explicit view / set-rules permissions. Sponsor access is not implemented in the current backend branch.