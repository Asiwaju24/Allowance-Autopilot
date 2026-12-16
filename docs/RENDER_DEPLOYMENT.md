# Render Deployment Guide

This repository includes a Render Blueprint at the repository root. It provisions:

- A Django API web service.
- A managed PostgreSQL database.
- A React/Vite static site.
- The API-to-frontend CORS configuration and SPA route fallback.

The intended demo URLs are:

- Frontend: https://allowance-autopilot-web-ryze26.onrender.com
- API: https://allowance-autopilot-api-ryze26.onrender.com

If those service names are unavailable in your Render workspace, change the names in `render.yaml` and keep the frontend API URL and backend CORS/CSRF origins in sync.

## Deploy from GitHub

1. Merge the deployment PR into `main`.
2. Sign in to Render and choose **New → Blueprint**.
3. Connect `Asiwaju24/Allowance-Autopilot` and select the `main` branch.
4. Review the resources in `render.yaml` (API, static site and PostgreSQL), then apply the Blueprint.
5. Wait for the API and frontend builds to finish. The API health check is `/api/health/`.
6. Open the frontend URL and complete the student and sponsor demo journey.

The Blueprint uses a generated Django secret key. The Anthropic API key is optional: add `ANTHROPIC_API_KEY` in the API service's Environment settings only if you want live provider responses. The app has deterministic fallbacks without it.

## Database migrations without Render Shell

**Do not run `python manage.py migrate` on your PC expecting it to update Render's database.** That command updates whichever database is configured in your local environment (normally local SQLite).

The API service's Render start command runs:

```sh
python manage.py migrate --noinput
python manage.py collectstatic --noinput
gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --timeout 120
```

Render injects the managed PostgreSQL connection as `DATABASE_URL`. Therefore, migrations run against the actual Render database automatically before Gunicorn starts. You do not need Shell access or a separate local-to-Render migration step. If a migration fails, the API process will not start and the Render deploy/health check will fail visibly rather than serving an unmigrated schema.

This start-command migration is intentional for the free web-service plan, where Render's `preDeployCommand` is not available. Keep the service at one instance for this hackathon deployment; do not scale multiple instances while migrations are part of startup.

## Important free-tier caveat

The Blueprint uses Render's free PostgreSQL plan for a short hackathon demo. Render free PostgreSQL databases are temporary and expire after the provider's free retention period (currently 30 days). Do not treat this as durable production storage. Export any demo data you need before expiry, or move to a paid database before relying on it long-term.

Free web services can also spin down when idle, so the first request after inactivity may be slow. This is a hosting limitation, not a wallet calculation delay.

## Local verification before deployment

From the repository root:

```bat
cd backend
py -3.11 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py migrate
python manage.py test
```

In a second Command Prompt:

```bat
cd frontend
npm install
npm run build
```

Local development continues to use SQLite when `DATABASE_URL` is empty. Render uses PostgreSQL through the same Django settings, so the application does not need a separate production code path.

## Troubleshooting

- **API deploy fails during migration:** open the failed deploy's logs in Render. Fix the migration or database error in a new PR; do not delete production migration files.
- **API health check fails:** open the API service URL ending in `/api/health/`. Confirm the service is running and inspect its deploy logs.
- **Frontend reports a network/CORS error:** verify `VITE_API_BASE_URL` points to the API URL and `DJANGO_CORS_ALLOWED_ORIGINS` / `DJANGO_CSRF_TRUSTED_ORIGINS` exactly match the frontend origin (scheme included, no trailing slash).
- **AI falls back to local wording:** this is expected when `ANTHROPIC_API_KEY` is not configured or the provider is unavailable.
- **Demo accounts are missing:** run `python manage.py seed_demo` against the intended database. The automatic deploy does not seed demo users or sample transactions.
