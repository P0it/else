-- else. M4b: daily radar shows a feed with thumbnails. The thumbnail is copied into the workspace at pull time
-- (platform CDN links expire and often refuse cross-site loading); thumb_file is a basename under cache/thumbs/radar.
alter table daily_items add column thumbnail_url text;
alter table daily_items add column thumb_file text;
alter table daily_items add column duration_sec real;
alter table daily_items add column author_name text;
