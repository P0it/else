import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import type { Metric, ObservedComment, ObservedVideo, Platform } from '../social/normalize';

const now = () => new Date().toISOString();

export type ScoutLane = 'trend' | 'original' | 'experimental';
export type ScoutStatus = 'new' | 'kept' | 'discarded' | 'needs_human';
export type ScoutAnalysis = { signal: string; audienceHypothesis: string; creativeNotes: string; originalityAngle: string };

type Row = {
   id: string;
   run_id: string | null;
   job_id: string | null;
   topic: string;
   url: string;
   platform: Platform;
   title: string;
   creator: string;
   published_at: string | null;
   duration_sec: number | null;
   thumbnail_url: string | null;
   observed_at: string;
   provenance: string;
   metrics: string;
   lane: ScoutLane | null;
   analysis: string;
   transcript_excerpt: string | null;
   comments: string | null;
   status: ScoutStatus;
   blocked_reason: string | null;
   idea_id: string | null;
   decided_at: string | null;
   created_at: string;
};

const dto = (r: Row) => ({
   id: r.id,
   jobId: r.job_id,
   topic: r.topic,
   url: r.url,
   platform: r.platform,
   title: r.title,
   creator: r.creator,
   publishedAt: r.published_at,
   durationSec: r.duration_sec,
   thumbnailUrl: r.thumbnail_url,
   observedAt: r.observed_at,
   provenance: r.provenance,
   metrics: JSON.parse(r.metrics) as Metric[],
   lane: r.lane,
   analysis: JSON.parse(r.analysis) as Partial<ScoutAnalysis>,
   transcriptExcerpt: r.transcript_excerpt,
   comments: r.comments ? (JSON.parse(r.comments) as ObservedComment[]) : null,
   status: r.status,
   blockedReason: r.blocked_reason,
   ideaId: r.idea_id,
   decidedAt: r.decided_at,
   createdAt: r.created_at,
});
export type ScoutReference = ReturnType<typeof dto>;

export function createScoutRepo(db: Db) {
   const get = (id: string) => {
      const r = db.prepare('select * from scout_references where id = ?').get(id) as Row | undefined;
      return r && dto(r);
   };
   return {
      get,
      /** Every URL already in the inbox, whatever its status: the scout never proposes them again. */
      knownUrls: () => new Set((db.prepare('select url from scout_references').all() as { url: string }[]).map((r) => r.url)),
      list(status?: ScoutStatus, limit = 200) {
         const rows = status
            ? (db.prepare('select * from scout_references where status = ? order by created_at desc, rowid desc limit ?').all(status, limit) as Row[])
            : (db.prepare('select * from scout_references order by created_at desc, rowid desc limit ?').all(limit) as Row[]);
         return rows.map(dto);
      },
      /** Inserts a found video. Returns null when the URL is already known (no duplicate, no resurrection of a discarded one). */
      record(input: {
         runId: string;
         jobId: string;
         topic: string;
         video: ObservedVideo;
         observedAt: string;
         provenance: string;
         lane: ScoutLane;
         analysis: ScoutAnalysis;
         transcriptExcerpt: string | null;
         comments: ObservedComment[] | null;
      }) {
         const id = randomUUID();
         const v = input.video;
         const changes = db
            .prepare(
               `insert into scout_references(id, run_id, job_id, topic, url, platform, title, creator, published_at, duration_sec, thumbnail_url, observed_at, provenance, metrics, lane, analysis, transcript_excerpt, comments, status, created_at)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?) on conflict(url) do nothing`
            )
            .run(
               id,
               input.runId,
               input.jobId,
               input.topic,
               v.url,
               v.platform,
               v.title,
               v.creator,
               v.publishedAt,
               v.durationSec,
               v.thumbnailUrl,
               input.observedAt,
               input.provenance,
               JSON.stringify(v.metrics),
               input.lane,
               JSON.stringify(input.analysis),
               input.transcriptExcerpt,
               input.comments ? JSON.stringify(input.comments) : null,
               now()
            ).changes;
         return changes ? get(id)! : null;
      },
      /** Fills the analysis of a reference that has none yet (one kept from the daily radar). Observed values are refreshed. */
      fillAnalysis(id: string, input: { runId: string; jobId: string; video: ObservedVideo; observedAt: string; lane: ScoutLane; analysis: ScoutAnalysis; transcriptExcerpt: string | null; comments: ObservedComment[] | null }) {
         const changes = db
            .prepare(
               `update scout_references set run_id = ?, job_id = ?, lane = ?, analysis = ?, metrics = ?, observed_at = ?,
                  transcript_excerpt = coalesce(?, transcript_excerpt), comments = coalesce(?, comments)
                where id = ? and analysis = '{}'`
            )
            .run(input.runId, input.jobId, input.lane, JSON.stringify(input.analysis), JSON.stringify(input.video.metrics), input.observedAt, input.transcriptExcerpt, input.comments ? JSON.stringify(input.comments) : null, id).changes;
         return changes ? get(id)! : null;
      },
      /** A video the owner picked from the daily radar: kept as observed, no lane and no analysis yet. */
      addFromDaily(input: { jobId: string | null; topic: string; video: ObservedVideo; observedAt: string; provenance: string }) {
         const id = randomUUID();
         const v = input.video;
         const changes = db
            .prepare(
               `insert into scout_references(id, job_id, topic, url, platform, title, creator, published_at, duration_sec, thumbnail_url, observed_at, provenance, metrics, analysis, status, created_at)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', 'new', ?) on conflict(url) do nothing`
            )
            .run(id, input.jobId, input.topic, v.url, v.platform, v.title, v.creator, v.publishedAt, v.durationSec, v.thumbnailUrl, input.observedAt, input.provenance, JSON.stringify(v.metrics), now()).changes;
         return changes ? get(id)! : null;
      },
      byUrl(url: string) {
         const r = db.prepare('select * from scout_references where url = ?').get(url) as Row | undefined;
         return r && dto(r);
      },
      /** A link the scout could not read (private, removed, rate limited): left for the owner to open. */
      flag(input: { runId: string; jobId: string; topic: string; url: string; platform: Platform; reason: string }) {
         const id = randomUUID();
         const t = now();
         const changes = db
            .prepare(
               `insert into scout_references(id, run_id, job_id, topic, url, platform, observed_at, provenance, status, blocked_reason, created_at)
                values (?, ?, ?, ?, ?, ?, ?, 'scout:flag', 'needs_human', ?, ?) on conflict(url) do nothing`
            )
            .run(id, input.runId, input.jobId, input.topic, input.url, input.platform, t, input.reason, t).changes;
         return changes ? get(id)! : null;
      },
      /** Moves a reference out of new/needs_human. Returns false when it was already decided. */
      decide(id: string, status: 'kept' | 'discarded', ideaId: string | null) {
         return (
            db
               .prepare("update scout_references set status = ?, idea_id = ?, decided_at = ? where id = ? and status in ('new','needs_human')")
               .run(status, ideaId, now(), id).changes > 0
         );
      },
   };
}

export type ScoutRepo = ReturnType<typeof createScoutRepo>;
