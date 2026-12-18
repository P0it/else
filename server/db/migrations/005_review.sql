-- else. M3b: review notes, human approval of a render, exports of approved renders.

-- Approval belongs to one render (which belongs to one edit version). A newer edit version means the
-- approval no longer covers the current edit: the UI asks for reapproval, the approval itself is kept as history.
alter table renders add column approved_at text;
alter table renders add column approval text;          -- JSON {checklist:{quality,identity,rights,facts,disclosure}, note}

create table review_notes (
   id text primary key,
   render_id text not null references renders(id) on delete cascade,
   at_sec real not null,
   text text not null,
   created_at text not null
);
create index review_notes_render on review_notes(render_id, at_sec);

-- Only exports whose copy was verified are recorded; queued/failed runs are jobs (review.export).
create table exports (
   id text primary key,
   project_id text not null references projects(id) on delete cascade,
   render_id text not null references renders(id) on delete cascade,
   edit_version_id text not null,
   job_id text,
   folder text not null,                -- absolute output folder (workspace exports/ or inside an approved root)
   file text not null,                  -- video file name inside folder
   sha256 text not null,
   size_bytes integer not null,
   created_at text not null
);
create index exports_project on exports(project_id, created_at desc);
