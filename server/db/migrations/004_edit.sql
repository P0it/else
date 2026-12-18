-- else. M3a: non-destructive edit versions (EDL snapshots) and rendered outputs.

create table edit_versions (
   id text primary key,
   project_id text not null references projects(id) on delete cascade,
   parent_id text references edit_versions(id) on delete set null,
   number integer not null,
   edl text not null,                    -- JSON else.edl/v1 {clips:[{id, assetId, inSec, outSec}]}; immutable once written
   note text not null default '',
   created_at text not null,
   unique (project_id, number)
);
create index edit_versions_project on edit_versions(project_id, number desc);

-- Only successful, validated renders are recorded. Queued/running/failed renders are jobs (edit.render).
create table renders (
   id text primary key,
   project_id text not null references projects(id) on delete cascade,
   edit_version_id text not null references edit_versions(id) on delete cascade,
   job_id text,
   preset text not null,
   fit text not null check (fit in ('contain','cover')),
   file text not null,                   -- file name inside workspace renders/ (derived output)
   width integer not null,
   height integer not null,
   duration_sec real not null,
   size_bytes integer not null,
   created_at text not null
);
create index renders_project on renders(project_id, created_at desc);
