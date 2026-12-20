-- else. M4b: top comments observed for a reference (JSON [{text, likes|null, postedAt|null}]), attached by the server
-- when the scout read them. Evidence for the audience hypothesis; null = not read.
alter table scout_references add column comments text;
