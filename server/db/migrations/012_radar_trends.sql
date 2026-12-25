-- else. M4c: the radar opens on a feed of what is moving today, without the owner typing anything first.
-- Today's topics come from Google Trends' public daily RSS (free, no key); each topic is then searched with the
-- Monid free tier like an owner keyword. origin says why a row is in the feed.

create table if not exists radar_trends (
   id text primary key,
   day text not null,                    -- local YYYY-MM-DD the pull belongs to
   rank integer not null,                -- order in the feed (1 = first)
   topic text not null,
   traffic text,                         -- as published, e.g. '200+'; null when absent
   picture_url text,
   news text not null default '[]',      -- JSON [{title, url, source}] as published
   observed_at text not null,
   provenance text not null,             -- e.g. 'google-trends:rss:KR'
   unique (day, topic)
);

alter table daily_items add column origin text not null default 'keyword' check (origin in ('trend','keyword','account'));
