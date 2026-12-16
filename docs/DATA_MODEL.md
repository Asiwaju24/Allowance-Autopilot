# Data Model

This document describes the initial domain model. Keep it aligned with implementation and migrations.

## User
- `id`: primary key.
- `email`: unique login identifier.
- `password`: Django password hash; never stored or returned in plain text.
- `role`: `student` or `sponsor`.

## Wallet
- `id`: primary key.
- `owner`: student user who owns the wallet.
- `period`: `weekly` or `monthly`.
- `period_start`: start date of the current funding period.
- `simulated_today`: wallet-controlled date used by all release operations.
- `currency_code`: display currency code, such as `NGN`.

Initial assumption: one wallet per student for the MVP.

## Envelope
- `id`: primary key.
- `wallet`: owning wallet.
- `name`: student-facing envelope name.
- `share_percent`: integer percentage in the complete wallet plan.
- `release_rule`: `lump` or `daily`.
- `balance`: integer minor units.
- `available_today`: integer minor units currently available to spend.
- `last_released_on`: date used to make daily release idempotent.

Envelope shares must total exactly 100 percent for the wallet.

## Transaction
- `id`: primary key.
- `envelope`: affected envelope.
- `type`: `income_allocation`, `release`, `spend`, `transfer` or `override_spend`.
- `amount`: positive integer minor units; type determines its direction/effect.
- `created_at`: timestamp.
- `note`: optional human-readable context.

Every balance movement must have a matching transaction. Related ledger and balance writes must run inside a database transaction. The envelope balance must reconcile to its transaction history under a documented accounting convention.

## SponsorLink
- `id`: primary key.
- `sponsor`: sponsor user.
- `wallet`: linked student wallet.
- `permissions`: explicit `view` and `set rules` permissions.

A sponsor can access only linked wallets and only actions allowed by the link.

## Money and release invariants

1. Store money in integer minor units; never use floating-point arithmetic.
2. Allocate income using integer arithmetic. The final envelope absorbs any rounding remainder.
3. Every balance change has a corresponding transaction and is atomic.
4. A release for the same envelope and simulated date can happen only once.
5. Daily availability accumulates; unspent daily availability rolls over within the current period.
6. Spending above `available_today` is rejected unless explicitly overridden; overrides are flagged.
7. All release logic uses `Wallet.simulated_today`, never the system clock.
8. Lump envelopes make their full balance available immediately.
9. Daily envelopes release a daily portion based on the period-start balance, using integer division; the final day receives the remainder.
10. New income starts a new period, resets `period_start` and recalculates daily release amounts.

## Open accounting decision

The ledger convention must make both current envelope balance and available-to-spend balance independently auditable. The backend must document whether releases are balance transfers between accounting buckets or availability-only ledger events before implementing the release engine. Do not silently change the product rules.
