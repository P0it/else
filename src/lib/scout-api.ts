/** Client for the reference scout (M4b). Mirrors server/scout/repo.ts and server/routes/scout.ts. */
import { request, type Idea, type IdeaLane, type IdeaMedium, type JobDetail, type Project, type Source } from '@/lib/api';

export type ScoutPlatform = 'youtube' | 'tiktok' | 'instagram';
export type ScoutStatus = 'new' | 'kept' | 'discarded' | 'needs_human';
export type ScoutMetric = { label: string; value: number | null; unit: string };
export type ScoutAnalysis = { signal?: string; audienceHypothesis?: string; creativeNotes?: string; originalityAngle?: string };
export type ScoutReference = {
   id: string;
   jobId: string | null;
   topic: string;
   url: string;
   platform: ScoutPlatform;
   title: string;
   creator: string;
   publishedAt: string | null;
   durationSec: number | null;
   thumbnailUrl: string | null;
   observedAt: string;
   provenance: string;
   metrics: ScoutMetric[];
   lane: IdeaLane | null;
   analysis: ScoutAnalysis;
   transcriptExcerpt: string | null;
   /** Top comments the scout read (observed); null = not read. */
   comments: { text: string; likes: number | null; postedAt: string | null }[] | null;
   status: ScoutStatus;
   blockedReason: string | null;
   ideaId: string | null;
   decidedAt: string | null;
   createdAt: string;
};
export type ScoutRunInput = { topic: string; platforms: ScoutPlatform[]; count: number; links: string[]; instagramHandles: string[] };
export type ScoutNewIdea = { title: string; lane: IdeaLane; medium?: IdeaMedium; why?: string; signal?: string | null; audienceHypothesis?: string | null; originality?: string };

export const scoutApi = {
   run: (input: ScoutRunInput) => request<JobDetail>('POST', '/api/scout/runs', input),
   references: () => request<{ references: ScoutReference[] }>('GET', '/api/scout/references'),
   link: (id: string, ideaId: string) => request<{ reference: ScoutReference; source: Source }>('POST', `/api/scout/references/${id}/link`, { ideaId }),
   newIdea: (id: string, input: ScoutNewIdea) => request<{ reference: ScoutReference; idea: Idea }>('POST', `/api/scout/references/${id}/new-idea`, input),
   discard: (id: string) => request<{ reference: ScoutReference }>('POST', `/api/scout/references/${id}/discard`, {}),
   /** Runs the scout on this one reference (no analysis yet). */
   analyze: (id: string) => request<JobDetail>('POST', `/api/scout/references/${id}/analyze`, {}),
};

/** Daily radar (free approximation of what is moving today). Mirrors server/radar/daily.ts and server/routes/radar.ts. */
export type WatchItem = { id: string; kind: 'keyword' | 'instagram'; value: string; createdAt: string };
export type DailyPlatform = 'youtube' | 'tiktok' | 'instagram' | 'x';
/** Why a row is in the feed: one of today's topics, an owner keyword, or a watched account. */
export type DailyOrigin = 'trend' | 'keyword' | 'account';
export type DailyTrend = { id: string; rank: number; topic: string; traffic: string | null; pictureUrl: string | null; news: { title: string; url: string; source: string }[]; observedAt: string; provenance: string };
export type MakeMode = 'footage' | 'generate';
export type DailyItem = {
   id: string;
   day: string;
   platform: DailyPlatform;
   source: string;
   origin: DailyOrigin;
   url: string;
   title: string;
   creator: string;
   publishedAt: string | null;
   metrics: ScoutMetric[];
   observedAt: string;
   provenance: string;
   referenceId: string | null;
   creatorName: string | null;
   durationSec: number | null;
   /** App-served local copy of the thumbnail, or null. */
   thumb: string | null;
};

export const radarApi = {
   watch: () => request<{ watch: WatchItem[] }>('GET', '/api/radar/watch'),
   addWatch: (kind: WatchItem['kind'], value: string) => request<{ watch: WatchItem[] }>('POST', '/api/radar/watch', { kind, value }),
   removeWatch: (id: string) => request<{ watch: WatchItem[] }>('DELETE', `/api/radar/watch/${id}`),
   daily: (day?: string) => request<{ day: string; today: string; trends: DailyTrend[]; items: DailyItem[]; days: { day: string; count: number }[] }>('GET', `/api/radar/daily${day ? `?day=${day}` : ''}`),
   run: () => request<JobDetail>('POST', '/api/radar/daily/run', {}),
   keep: (id: string) => request<{ item: DailyItem; reference: ScoutReference; alreadyInInbox: boolean }>('POST', `/api/radar/daily/items/${id}/keep`, {}),
   make: (id: string, mode: MakeMode) => request<{ project: Project; jobId: string; transcript: boolean }>('POST', `/api/radar/daily/items/${id}/make`, { mode }),
};
