# Allowance Autopilot

> Students don't run out of money, they run out of plan.

Allowance Autopilot helps students make an allowance last by dividing incoming simulated money into spending envelopes and releasing daily amounts across a weekly or monthly period. A student can invite a parent or sponsor to view the wallet and, if they choose, manage release rules.

## Implemented product flows

- Student and sponsor registration/login with JWT authentication.
- One weekly or monthly wallet per student.
- Student-defined weekly/monthly budgets: students choose their own expense categories and enter the amount each category costs; they can revise the plan as prices change.
- Allocation shares are derived from those amounts; if actual allowance differs from the plan total, it is split proportionally.
- Integer-minor-unit income allocation; the final envelope receives any rounding remainder.
- Daily drip and immediate lump release, simulated-day advancement and rollover.
- Spending limits, explicit overrides, idempotent requests and transaction ledger.
- Deterministic spending forecast plus optional AI-written calm guidance.
- Anthropic-powered envelope plan suggestions with strict output validation and local fallback.
- Sponsor invitation and student acceptance, view/rule permissions, sponsor wallet dashboard and revocation.
- Responsive React student and sponsor workspaces.

## Product boundaries

- All money is simulated. The app does not hold funds or connect to banks or payment processors.
- The backend is the source of truth for balances, releases and numeric forecasts.
- AI is advisory only. It never moves money, changes balances or calculates forecast numbers.
- Sponsor access requires student acceptance and is revocable by either party.
- Real payments, merchant QR, airtime/data APIs, group dues, bank linking and push notifications are not included in this hackathon prototype.

## Technology

Backend: Python 3.11+, Django, Django REST Framework, SimpleJWT, django-cors-headers, python-dotenv and Anthropic SDK. Frontend: React, Vite, Tailwind CSS and React Router. Local database: SQLite. Render deployment: managed PostgreSQL, Gunicorn and WhiteNoise.

## Local setup (Windows Command Prompt)

### Backend

```bat
cd backend
py -3.11 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Optional AI setup: add `ANTHROPIC_API_KEY` to `backend/.env`. Set `ANTHROPIC_MODEL` if your account uses a different currently supported model. The app uses a safe local fallback when the key is absent or the provider is unavailable.

### Frontend

```bat
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. The Vite API proxy sends `/api` requests to http://127.0.0.1:8000.

## Fictional demo accounts

- Student: `demo.student@example.test` / `DemoStudent123!`
- Sponsor: `demo.sponsor@example.test` / `DemoSponsor123!`

These accounts and balances are synthetic demo data. Change the passwords before using a shared environment.

## Deploy to Render

A root-level `render.yaml` Blueprint defines the API, PostgreSQL database and React static site. Connect this repository to Render as a Blueprint and apply the resources. The API startup runs database migrations and repeatable synthetic demo seeding before starting Gunicorn. No Render Shell access is required.

See [docs/RENDER_DEPLOYMENT.md](docs/RENDER_DEPLOYMENT.md) for the exact deployment steps, health-check URL, migration behaviour and free-tier limitations.

**Important:** running `python manage.py migrate` on your PC changes your local database, not Render's database. Render migrations run on Render using its injected `DATABASE_URL`.

## Money integrity

- Store money as integer minor units (kobo/cents), never floats.
- Allocation shares must total 100%; the final envelope absorbs rounding remainder.
- `balance` is unreleased money; `available_today` is released money.
- Release transfers between buckets and creates a ledger entry; it does not create money.
- Every balance movement is atomic and represented in the transaction ledger.
- Spending above `available_today` requires an explicit override and flagged ledger entry.
- Spend requests require an `Idempotency-Key` header.
- Release calculations use `simulated_today`, not the server clock.

## Verification

From `backend/`: `python manage.py check`, `python manage.py makemigrations --check --dry-run`, `python manage.py migrate`, `python manage.py test`, and `python manage.py seed_demo`.

From `frontend/`: `npm install` and `npm run build`.

GitHub Actions runs backend checks, migration checks, tests, repeatable demo seeding and the Vite production build.

## Limitations

This is a hackathon prototype using simulated money, not a bank account, savings product, payment service or financial institution. Sponsor permissions cover wallet viewing and envelope release rules. AI suggestions are optional and must be reviewed by the student. Render's free PostgreSQL plan is temporary; it is suitable for a short-lived demo, not durable production storage.
