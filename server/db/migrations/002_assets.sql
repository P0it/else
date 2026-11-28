-- else. M2b: assets referenced in place (originals never copied/moved/deleted).
create table assets (
   id text primary key,
   path text not null,                 -- real path of the primary original
   hash text not null unique,          -- sha256 of file content (dedupe key)
   kind text not null check (kind in ('image','video','audio')),
   size_bytes integer not null,
   mtime_ms integer,
   width integer,
   height integer,
   duration_sec real,
   codec text,
   fps real,
   audio_codec text,
   thumb_file text,                    -- file name inside workspace cache/thumbs (derived)
   tags text not null default '[]',    -- JSON array
   rights text not null default '',
   parent_id text references assets(id) on delete set null,
   imported_at text not null,
   updated_at text not null
);
create index assets_kind on assets(kind);
create index assets_imported on assets(imported_at desc);

-- Additional locations of byte-identical files (duplicates are counted, not stored twice).
create table asset_aliases (
   path text primary key,
   asset_id text not null references assets(id) on delete cascade,
   added_at text not null
);
create index asset_aliases_asset on asset_aliases(asset_id);
