-- else. M2a: settings, jobs, job events. Timestamps are ISO-8601 UTC strings.
create table settings (
   key text primary key,
   value text not null,          -- JSON
   updated_at text not null
);

create table jobs (
   id text primary key,
   type text not null,
   status text not null check (status in ('queued','running','waiting_user','succeeded','failed','canceled','interrupted')),
   input text not null default '{}',   -- JSON
   output text,                        -- JSON
   error text,
   progress real,                      -- 0..1, null when not measurable
   attempt integer not null default 1,
   parent_id text references jobs(id),
   cost_amount real,                   -- actual recorded cost, never estimated
   cost_currency text,
   created_at text not null,
   started_at text,
   finished_at text
);
create index jobs_status on jobs(status);
create index jobs_created on jobs(created_at desc);

create table job_events (
   id integer primary key autoincrement,
   job_id text not null references jobs(id) on delete cascade,
   at text not null,
   level text not null check (level in ('info','warn','error')),
   message text not null
);
create index job_events_job on job_events(job_id, id);
