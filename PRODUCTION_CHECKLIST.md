# Production Checklist

## Project Status

TwinIQ Decision Hub is complete as a full-stack retail data analytics project.

## Implemented

- React executive analytics dashboard
- Node.js backend API
- PostgreSQL persistence support
- Admin authentication endpoints
- Backend upload storage
- Request and error logging
- Server-sent events for live backend updates
- OpenAI-backed AI advisor endpoint
- Static production server for `dist/`
- Dataset catalog API
- Backend analysis API
- Saved analysis-run APIs
- Upload analysis API
- 10 complete retail twin datasets
- Public retail and economic datasets
- Business health, statistics, forecast, customer, scenario, supply chain, AI advisor, cloud analytics, real-time, and ESG modules
- Section-wise audio summaries
- Dataset readiness validation
- Runtime error boundary
- Responsive UI
- Frontend analytics tests
- Backend analytics tests

## Verified Commands

```bash
npm test
npm run build
npm run lint
npm audit --omit=dev
```

## Full-Stack Run

```bash
npm run build
npm start
```

Default production URL:

```text
http://localhost:4173
```

## Backend Endpoints

```text
GET  /api/health
GET  /api/db/status
POST /api/auth/login
GET  /api/auth/me
GET  /api/events
GET  /api/datasets
GET  /api/datasets/:id/analysis
GET  /api/datasets/:id/analysis?save=true
POST /api/analyze
POST /api/uploads
GET  /api/uploads
GET  /api/analysis-runs
GET  /api/analysis-runs/:id
POST /api/ai/advisor
```

## PostgreSQL

Persistence is enabled when `DATABASE_URL` is configured.

```bash
npm run db:init
npm run build
npm start
```

## Required Production Secrets

```text
DATABASE_URL
ADMIN_USER
ADMIN_PASSWORD
AUTH_SECRET
```

Optional:

```text
OPENAI_API_KEY
OPENAI_MODEL
PGSSL
```

## Deployment Fit

Best deployment targets:

- Render
- Railway
- Fly.io
- AWS EC2
- Any Node.js host that supports `npm run build` and `npm start`

Frontend-only hosts such as Vercel or Netlify can deploy the dashboard, but the backend API should be deployed separately unless configured as serverless functions.

## Honest Scope

This project is production-grade for a placement/demo data analytics portfolio.

It is not claiming to be a live enterprise SaaS system with real ERP integrations,
Kafka infrastructure, or deployed AWS services. Those can be added as a next
phase if required.
