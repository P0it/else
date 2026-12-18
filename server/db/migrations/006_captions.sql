-- else. M3c: render options. Captions themselves live in the edit version's EDL (output timeline).
alter table renders add column captions_burned integer not null default 0;
alter table renders add column loudness text not null default 'off' check (loudness in ('off','platform'));
