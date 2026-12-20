-- else. M4b: daily radar (free approximation of "what is moving today"). Once a day the server pulls recent,
-- high-reaction public posts for the owner's keywords and watched Instagram accounts. No agent, no cost.

create table if not exists radar_watch (
   id text primary key,
   kind text not null check (kind in ('keyword','instagram')),
   value text not null,
   created_at text not null,
   unique (kind, value)
);

create table if not exists daily_items (
   id text primary key,
   day text not null,                    -- local YYYY-MM-DD the pull belongs to
   job_id text,
   platform text not null check (platform in ('youtube','tiktok','instagram','x')),
   source text not null,                 -- the keyword or '@account' that found it
   url text not null,
   title text not null default '',
   creator text not null default '',
   published_at text,
   metrics text not null default '[]',   -- JSON [{label, value|null, unit}] as observed; null = unknown
   observed_at text not null,
   provenance text not null,             -- e.g. 'monid:sft/free/tiktok/search'
   reference_id text references scout_references(id) on delete set null,
   created_at text not null,
   unique (day, url)
);
create index if not exists daily_items_day on daily_items(day, platform);
