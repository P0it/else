/** Client for the reference scout (M4b). Mirrors server/scout/repo.ts and server/routes/scout.ts. */
import { request, type Idea, type IdeaLane, type IdeaMedium, type JobDetail, type Source } from '@/lib/api';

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
};
