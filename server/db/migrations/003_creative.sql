-- else. M2c: ideas/sources (Radar), projects, script versions, shots, candidates, project ↔ asset links.

create table ideas (
   id text primary key,
   title text not null,
   lane text not null check (lane in ('trend','original','experimental')),
   medium text not null default 'short' check (medium in ('short','long','vertical')),
   status text not null default 'new' check (status in ('new','saved','rejected')),
   pinned integer not null default 0,
   why text not null default '',
   signal text,                         -- null = unknown (never invented)
   audience_hypothesis text,
   commercial_evidence text,
   originality text not null default '',
   alternatives text not null default '[]',
   tags text not null default '[]',
   cover_asset_id text references assets(id) on delete set null,
   project_id text,                     -- set when promoted
   created_at text not null,
   updated_at text not null
);
create index ideas_updated on ideas(updated_at desc);

create table sources (
   id text primary key,
   idea_id text not null references ideas(id) on delete cascade,
   title text not null,
   url text not null,
   observed_at text not null,
   provenance text not null,
   metric_label text,
   metric_value real,                   -- null = unknown
   metric_unit text,
   metric_denominator text,
   created_at text not null
);
create index sources_idea on sources(idea_id);

create table projects (
   id text primary key,
   title text not null,
   mode text not null check (mode in ('idea','raw')),
   stage text not null default 'brief' check (stage in ('brief','script','storyboard','production','edit','review')),
   format text not null default '',
   language text not null default '',
   next_step text not null default '',
   brief text not null default '{}',     -- JSON {audience, format, length, language, mood, budget, boundaries}
   hooks text not null default '[]',     -- JSON [{id:'A'|'B'|'C', text}]
   cover_asset_id text references assets(id) on delete set null,
   idea_id text references ideas(id) on delete set null,
   created_at text not null,
   updated_at text not null
);
create index projects_updated on projects(updated_at desc);

create table script_versions (
   id text primary key,
   project_id text not null references projects(id) on delete cascade,
   parent_id text references script_versions(id) on delete set null,
   number integer not null,
   text text not null,
   note text not null default '',
   approved integer not null default 0,
   created_at text not null,
   unique (project_id, number)
);

create table shots (
   id text primary key,
   project_id text not null references projects(id) on delete cascade,
   position integer not null,
   title text not null,
   purpose text not null default '',
   duration_sec real not null default 3,
   framing text not null default '',
   motion text not null default '',
   lighting text not null default '',
   audio text not null default '',
   source_type text not null default 'B-roll' check (source_type in ('A-roll','B-roll','생성형','화면 녹화')),
   refs text not null default '[]',
   prompt text not null default '',
   status text not null default 'planned' check (status in ('planned','ready','waiting','imported','approved','failed')),
   approved_candidate_id text,
   created_at text not null,
   updated_at text not null
);
create index shots_project on shots(project_id, position);

create table candidates (
   id text primary key,
   shot_id text not null references shots(id) on delete cascade,
   asset_id text references assets(id) on delete set null,
   provider text not null,
   mode text not null default 'manual' check (mode in ('manual','adapter')),
   prompt text not null default '',
   cost_amount real,                     -- actual recorded cost only
   cost_currency text,
   note text not null default '',
   created_at text not null
);
create index candidates_shot on candidates(shot_id);

create table project_assets (
   project_id text not null references projects(id) on delete cascade,
   asset_id text not null references assets(id) on delete cascade,
   role text not null default 'reference',
   created_at text not null,
   primary key (project_id, asset_id)
);
