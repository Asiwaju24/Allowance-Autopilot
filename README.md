# Allowance Autopilot

> **Students don't run out of money, they run out of plan.**

Allowance Autopilot is a student-wellbeing project for **Ryze Hacks 2026**. It helps students make an allowance last by dividing incoming simulated money into spending envelopes and releasing daily amounts across a weekly or monthly period.

The product is designed to make money feel more predictable, not to shame students. A sponsor can optionally view a linked wallet and manage the permissions they have been granted.

## Project status

This repository is at the foundation stage. This branch establishes the project structure, development configuration, API contract, data model and decisions. Core wallet behaviour is not implemented yet.

## Product boundaries

- All money is simulated for the hackathon. The application will not hold real funds or connect to banks or payment processors.
- The production concept would use a licensed payments partner for custody.
- The backend is the source of truth for balances and release calculations.
- The frontend displays API results; it must not calculate or mutate wallet balances.
- AI may suggest a plan or phrase a forecast, but it must never calculate or change money.
- Real payments, vendor QR/pay-codes, airtime/data purchase APIs, group dues, bank linking and push notifications are roadmap items, not hackathon scope.

## Planned capabilities

**Must ship:** account and wallet creation; weekly/monthly wallet periods; envelope setup; income allocation; daily release and simulated-day advancement; spend logging with limits and explicit overrides; per-envelope dashboard; transaction ledger integrity with tests.

**Should ship if the core is stable:** AI plan suggestions with deterministic fallback; arithmetic forecast and calm nudges; sponsor view and permission-based rules; accessibility pass.

See [API contract](docs/API_CONTRACT.md), [data model](docs/DATA_MODEL.md), [decision log](docs/DECISIONS.md) and [demo script](docs/DEMO_SCRIPT.md).

## Technology

- Backend: Python 3.11+, Django, Django REST Framework, SimpleJWT, django-cors-headers, python-dotenv.
- Frontend: React, Vite, Tailwind CSS and React Router.
- Local database: SQLite.
- AI: Anthropic API, called from Django only. The key must never be sent to the browser.

## Requirements

Python 3.11+, Node.js 20+, npm and Git.

## Local setup

### Backend

```bat
cd backend
py -3.11 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py runserver
```

API development server: `http://127.0.0.1:8000/`.

### Frontend

Open a second terminal at the repository root:

```bat
cd frontend
copy .env.example .env
npm install
npm run dev
```

Vite normally serves at `http://localhost:5173`.

The project is being scaffolded in stages. Commands that depend on unfinished features will become usable as those features are implemented.

## Configuration and secrets

Copy the relevant `.env.example` to `.env`. Never commit real credentials, API keys, tokens or personal data. The backend reads `ANTHROPIC_API_KEY` server-side; the frontend must never receive it.

## Money integrity

- Store money as integer minor units (kobo/cents), never floats.
- Allocation shares must total 100%; the final envelope absorbs integer rounding remainder.
- Every balance movement must have a matching transaction and be atomic.
- Release and spend operations must be idempotent where applicable.
- Spending above `available_today` requires an explicit override and flagged ledger entry.
- Release calculations use `simulated_today`, not the server clock.

## Demo data

A `seed_demo` management command is planned. Demo credentials will be documented only after the command is implemented and verified. Seed data must be synthetic.

## Verification

Backend: `cd backend && python manage.py test`  
Frontend: `cd frontend && npm run build`

## Limitations and roadmap

This is a hackathon prototype using simulated money. It is not a bank account, savings product, payment service or financial institution. Real payments, merchant payments, QR codes, airtime/data purchases, group dues, bank linking and push notifications are explicitly out of scope.

## Contribution workflow

Do not commit directly to `main`. Work on focused `agent/<role>/<feature>` branches and open a pull request into `main`. Keep changes small, tested and consistent with the API contract. The human product lead is the final reviewer.
