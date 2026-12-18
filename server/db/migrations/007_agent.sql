-- else. M4a: agent runs and their proposals. Agents never write project data directly:
-- they record a proposal, and the owner decides which parts are applied.

create table if not exists agent_runs (
   id text primary key,
   job_id text,
   agent text not null,                  -- e.g. 'director'
   actor text not null,                  -- who the run acts for; 'owner' until multi-user exists
   project_id text references projects(id) on delete cascade,
   model text,
   auth_source text,                     -- SDK apiKeySource; must be 'none' (subscription), never an API key
   cost_usd real,                        -- as reported by the SDK (notional on a subscription)
   usage text,                           -- JSON usage block from the SDK result
   turns integer,
   status text not null check (status in ('running','succeeded','failed')),
   error text,
   created_at text not null,
   finished_at text
);
create index if not exists agent_runs_project on agent_runs(project_id, created_at desc);

create table if not exists agent_proposals (
   id text primary key,
   run_id text not null references agent_runs(id) on delete cascade,
   project_id text not null references projects(id) on delete cascade,
   kind text not null,                   -- e.g. 'director.draft'
   payload text not null,                -- JSON, validated against the kind's schema before insert
   payload_hash text not null,           -- sha256 of payload; a decision must name the hash it saw
   status text not null default 'pending' check (status in ('pending','applied','rejected')),
   decision text,                        -- JSON of what was applied (which parts)
   decided_by text,
   decided_at text,
   created_at text not null
);
create index if not exists agent_proposals_project on agent_proposals(project_id, created_at desc);
