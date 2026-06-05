import pg from 'pg'

const { Pool } = pg

let pool

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL)
}

export function getPool() {
  if (!isDatabaseConfigured()) {
    return undefined
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
    })
  }
  return pool
}

export async function initializeDatabase() {
  const db = getPool()
  if (!db) {
    return { configured: false, initialized: false }
  }

  await db.query(`
    create table if not exists analysis_runs (
      id bigserial primary key,
      dataset_id text not null,
      dataset_name text not null,
      provider text,
      row_count integer not null default 0,
      revenue numeric,
      gross_margin numeric,
      cloud_readiness integer,
      analysis jsonb not null,
      created_at timestamptz not null default now()
    );

    create index if not exists analysis_runs_created_at_idx
      on analysis_runs (created_at desc);

    create index if not exists analysis_runs_dataset_id_idx
      on analysis_runs (dataset_id);

    create table if not exists uploaded_datasets (
      id text primary key,
      name text not null,
      file_path text not null,
      bytes integer not null,
      row_count integer not null default 0,
      analysis_run_id bigint references analysis_runs(id) on delete set null,
      created_at timestamptz not null default now()
    );
  `)

  return { configured: true, initialized: true }
}

export async function saveUploadedDataset({ upload, analysisRunId, rowCount }) {
  const db = getPool()
  if (!db) {
    return undefined
  }

  const result = await db.query(
    `
      insert into uploaded_datasets (
        id,
        name,
        file_path,
        bytes,
        row_count,
        analysis_run_id
      )
      values ($1, $2, $3, $4, $5, $6)
      returning id, name, bytes, row_count, analysis_run_id, created_at
    `,
    [upload.id, upload.name, upload.path, upload.bytes, rowCount, analysisRunId ?? null],
  )
  return result.rows[0]
}

export async function listUploadedDatasets(limit = 20) {
  const db = getPool()
  if (!db) {
    return []
  }

  const result = await db.query(
    `
      select id, name, bytes, row_count, analysis_run_id, created_at
      from uploaded_datasets
      order by created_at desc
      limit $1
    `,
    [Math.min(Math.max(Number(limit) || 20, 1), 100)],
  )
  return result.rows
}

export async function checkDatabase() {
  const db = getPool()
  if (!db) {
    return { configured: false, connected: false }
  }
  const result = await db.query('select now() as now')
  return { configured: true, connected: true, now: result.rows[0].now }
}

export async function saveAnalysisRun({ dataset, analysis }) {
  const db = getPool()
  if (!db) {
    return undefined
  }

  const result = await db.query(
    `
      insert into analysis_runs (
        dataset_id,
        dataset_name,
        provider,
        row_count,
        revenue,
        gross_margin,
        cloud_readiness,
        analysis
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8)
      returning id, created_at
    `,
    [
      dataset.id,
      dataset.name,
      dataset.provider,
      analysis.rows,
      analysis.metrics.revenue,
      analysis.metrics.grossMargin,
      analysis.operations.cloudReadiness,
      analysis,
    ],
  )

  return result.rows[0]
}

export async function listAnalysisRuns(limit = 20) {
  const db = getPool()
  if (!db) {
    return []
  }

  const result = await db.query(
    `
      select
        id,
        dataset_id,
        dataset_name,
        provider,
        row_count,
        revenue,
        gross_margin,
        cloud_readiness,
        created_at
      from analysis_runs
      order by created_at desc
      limit $1
    `,
    [Math.min(Math.max(Number(limit) || 20, 1), 100)],
  )
  return result.rows
}

export async function getAnalysisRun(id) {
  const db = getPool()
  if (!db) {
    return undefined
  }

  const result = await db.query('select * from analysis_runs where id = $1', [id])
  return result.rows[0]
}
