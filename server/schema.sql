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
