# TwinIQ Decision Hub

Full-stack retail data analytics project for decision intelligence. The app
combines a clean React dashboard with a Node analytics API that serves datasets,
computes backend summaries, and hosts the production frontend build.

## What It Includes

- React + TypeScript executive analytics dashboard
- Node.js backend API with no heavy framework dependency
- 10 complete retail twin datasets plus public retail datasets
- Forecasting, statistics, customer, scenario, supply chain, AI advisor, cloud,
  real-time, and ESG modules
- Section-wise audio summaries in the browser
- Dataset validation, readiness checks, and runtime error recovery
- Backend analytics tests and frontend analytics tests

## Run Locally

Install dependencies:

```bash
npm install
```

Run frontend only during UI development:

```bash
npm run dev
```

Build and run the full-stack production server:

```bash
npm run build
npm start
```

The production server runs on:

```text
http://localhost:4173
```

Use a different port:

```bash
PORT=8080 npm start
```

On Windows PowerShell:

```powershell
$env:PORT=8080; npm start
```

## Backend API

Health:

```http
GET /api/health
```

Database status:

```http
GET /api/db/status
```

Admin login:

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "your-password"
}
```

Authenticated requests use:

```http
Authorization: Bearer <token>
```

Dataset catalog:

```http
GET /api/datasets
```

Analyze a bundled dataset:

```http
GET /api/datasets/complete-retail-twin-01/analysis
```

Analyze and save a bundled dataset to PostgreSQL:

```http
GET /api/datasets/complete-retail-twin-01/analysis?save=true
```

Analyze uploaded CSV text:

```http
POST /api/analyze
Content-Type: application/json

{
  "name": "my-retail-file.csv",
  "csv": "date,quantity,revenue\n2026-01-01,4,1000",
  "save": true
}
```

Store an uploaded dataset on the backend, analyze it, and save metadata:

```http
POST /api/uploads
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "retail.csv",
  "csv": "date,quantity,revenue\n2026-01-01,4,1000"
}
```

List stored uploads:

```http
GET /api/uploads
```

Natural-language AI advisor:

```http
POST /api/ai/advisor
Content-Type: application/json

{
  "datasetId": "complete-retail-twin-01",
  "question": "What should the CEO do next?"
}
```

Live backend events:

```http
GET /api/events
```

List saved analysis runs:

```http
GET /api/analysis-runs
```

Fetch one saved analysis run:

```http
GET /api/analysis-runs/1
```

## PostgreSQL

The backend works without PostgreSQL, but persistence is enabled when
`DATABASE_URL` is configured.

Example:

```bash
DATABASE_URL="postgres://user:password@localhost:5432/twiniq" npm run db:init
npm run build
DATABASE_URL="postgres://user:password@localhost:5432/twiniq" npm start
```

On Windows PowerShell:

```powershell
$env:DATABASE_URL="postgres://user:password@localhost:5432/twiniq"
npm run db:init
npm run build
npm start
```

If your hosted PostgreSQL requires SSL:

```bash
PGSSL=true npm start
```

## Production Environment Variables

```text
DATABASE_URL=postgres://...
PGSSL=true
ADMIN_USER=admin
ADMIN_PASSWORD=<strong password>
AUTH_SECRET=<long random secret>
OPENAI_API_KEY=<optional OpenAI key>
OPENAI_MODEL=gpt-5.4-mini
```

OpenAI is optional. If `OPENAI_API_KEY` is missing, `/api/ai/advisor`
returns a clear configuration message instead of crashing.

## Verification

Run all tests:

```bash
npm test
```

Run production build:

```bash
npm run build
```

Run lint:

```bash
npm run lint
```

Run production dependency audit:

```bash
npm audit --omit=dev
```

## Deploy

For a full-stack deployment, use a Node hosting platform such as Render,
Railway, Fly.io, or an AWS EC2 instance.

Deployment config files included:

- `render.yaml`
- `railway.json`
- `Dockerfile`
- `Procfile`
- `vercel.json` for frontend-only Vercel deployment
- `.github/workflows/ci.yml`

Recommended deploy commands:

```bash
npm install
npm run build
npm start
```

The server serves both:

- Frontend static files from `dist/`
- Backend routes under `/api/*`

For frontend-only deployment, platforms like Vercel/Netlify can still deploy
the Vite build, but the backend API will not be available unless deployed
separately.
