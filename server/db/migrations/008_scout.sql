-- else. M4b: reference scout inbox. The scout agent records public videos it found (through Monid's free
-- tier); the owner keeps them (as an idea source / new idea) or discards them. Metrics are copied from the
-- observed data by the server, never written by the agent; null = unknown.

create table if not exists scout_references (
   id text primary key,
   run_id text references agent_runs(id) on delete set null,
   job_id text,
   topic text not null,
   url text not null unique,              -- normalized; a discarded URL is never proposed again
   platform text not null check (platform in ('youtube','tiktok','instagram')),
   title text not null default '',
   creator text not null default '',
   published_at text,
   duration_sec real,
   thumbnail_url text,
   observed_at text not null,
   provenance text not null,             -- e.g. 'monid:sft/free/tiktok/search'
   metrics text not null default '[]',   -- JSON [{label, value|null, unit}]
   lane text check (lane in ('trend','original','experimental')),
   analysis text not null default '{}',  -- JSON {signal, audienceHypothesis, creativeNotes, originalityAngle}; shown as 추정
   transcript_excerpt text,               -- first part of the transcript when the agent read it
   status text not null default 'new' check (status in ('new','kept','discarded','needs_human')),
   blocked_reason text,
   idea_id text references ideas(id) on delete set null,
   decided_at text,
   created_at text not null
);
create index if not exists scout_references_status on scout_references(status, created_at desc);

-- agent_runs.project_id stays null for runs that are not about one project (the scout).
