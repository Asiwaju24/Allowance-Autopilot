# Demo Script

**Target length:** approximately 3 minutes. Use synthetic seeded accounts and demonstrate only flows verified on the branch being recorded.

| Time | Demo beat | What to show | Proof point |
|---|---|---|---|
| 0:00–0:20 | The problem | Explain how students receive allowance in lumps and can run short before the next one. | Student money-management problem. |
| 0:20–0:45 | Student setup | Register or sign in, choose weekly/monthly, create an envelope plan totalling 100%. | Personalised and validated plan. |
| 0:45–1:05 | AI planning | Describe a typical student's expenses, request a suggestion, review it and apply it before funding. | AI suggestion is validated and student-controlled; fallback remains available. |
| 1:05–1:25 | Add allowance | Add simulated income and show the split across envelopes. | Integer allocation and rounding remainder. |
| 1:25–1:45 | Daily release | Advance the simulated date and show daily availability/rollover. | Release engine uses simulated date. |
| 1:45–2:05 | Spend and ledger | Record a spend, show an over-limit block and explicit override. | Idempotent spend and auditable ledger. |
| 2:05–2:25 | Forecast and nudge | Show deterministic forecast, then request calm AI wording. | AI never changes numeric forecast. |
| 2:25–2:50 | Sponsor access | Sign in as sponsor, invite student; accept from student account; show view and release-rule permissions. | Student approval and revocation controls. |
| 2:50–3:00 | Scope | State that balances are simulated and real payment integrations are future work. | Honest product boundary. |

## Demo accounts

- Student: `demo.student@example.test` / `DemoStudent123!`
- Sponsor: `demo.sponsor@example.test` / `DemoSponsor123!`

## Recording checklist

- [ ] Run migrations and `python manage.py seed_demo` twice to confirm repeatability.
- [ ] Use synthetic demo accounts and data only.
- [ ] Verify the AI key is configured only on the backend; otherwise demonstrate the visible fallback.
- [ ] Show the sponsor invitation being accepted by the student before the sponsor views the wallet.
- [ ] Show that the student can change permissions or revoke access.
- [ ] Keep the date-advance control visibly labelled as simulated.
- [ ] Do not show API keys, local environment files or personal data.
