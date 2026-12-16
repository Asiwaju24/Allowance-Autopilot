# Allowance Autopilot

> Students don't run out of money, they run out of plan.

Allowance Autopilot is a student-wellbeing project for Ryze Hacks 2026. It helps students make an allowance last by dividing incoming simulated money into spending envelopes and releasing daily amounts across a weekly or monthly period.

## Project status

The foundation has been merged to main. The current backend feature branch adds the core student wallet flow: authentication, wallet and envelope setup, income allocation, daily/lump release, simulated-day advancement, spending with explicit overrides, transaction history and deterministic forecasts. This work is awaiting review and runtime verification; unmerged branch functionality is not live on main.

## Product boundaries

- All money is simulated. The app does not hold real funds or connect to banks or payment processors.
- A production version would use a licensed payments partner for custody.
- The backend is the source of truth for balances and release calculations.
- The frontend displays API results and must not calculate or mutate wallet balances.
- AI may suggest a plan or phrase a forecast, but never calculates or changes money.
- Real payments, merchant QR, airtime/data APIs, group dues, bank linking and push notifications are out of scope.

## Core capabilities being implemented

- Student registration and login using email and JWT.
- One weekly or monthly wallet per student.
- Envelope plan with whole-number shares totalling 100%.
- Integer-minor-unit income allocation with final-envelope rounding remainder.
- Daily drip release and immediate lump release, driven by simulated date.
- Spending limits with explicit, flagged override.
- Transaction history and deterministic arithmetic forecast.

Sponsor permissions and Anthropic-powered plan suggestions are deferred until the student flow is stable.

## Technology

Backend: Python 3.11+, Django, Django REST Framework, SimpleJWT, django-cors-headers, python-dotenv. Frontend: React, Vite, Tailwind CSS and React Router. Local database: SQLite. AI: Anthropic API from Django only; the key must never reach the browser.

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
python manage.py seed_demo
python manage.py runserver
```

Fictional demo login: demo.student@example.test / DemoStudent123!. Change this password before using any shared environment.

### Frontend

```bat
cd frontend
copy .env.example .env
npm install
npm run dev
```

Vite normally serves at http://localhost:5173. API development server: http://127.0.0.1:8000/.

## Money integrity

- Store money as integer minor units (kobo/cents), never floats.
- Allocation shares must total 100%; the final envelope absorbs rounding remainder.
- balance is unreleased money; available_today is released money. Release transfers between these buckets and creates a ledger entry.
- Every balance movement is atomic and represented in the transaction ledger.
- Spending above available_today requires an explicit override and flagged ledger entry.\n- Spend requests require an Idempotency-Key header so network retries cannot deduct money twice.
- Release calculations use simulated_today, not the server clock.

## Verification

Backend: cd backend && python manage.py check && python manage.py test. Frontend: cd frontend && npm run build. These commands still need to be run against the current feature branch before the pull request is ready.

## Limitations

This is a hackathon prototype using simulated money, not a bank account, savings product, payment service or financial institution. Sponsor permissions, AI plan suggestions, merchant payments, QR codes, airtime/data purchases, group dues, bank linking and push notifications are not part of the verified core flow.

## Contribution workflow

Do not commit directly to main. Work on focused agent/<role>/<feature> branches and open a pull request into main. Keep changes small, tested and consistent with the API contract.