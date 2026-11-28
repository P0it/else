/**
 * Domain types shaped after PRD §7 data model. M1b fixtures carry `demo: true`.
 * Nothing here is persisted or fetched — M2 replaces these with SQLite-backed records.
 */
import type { Status } from '@/patterns/StatusChip';
import type { MediaRatio } from '@/patterns/MediaFrame';

export type ProjectMode = 'idea' | 'raw';
export type ProjectStage = 'brief' | 'script' | 'storyboard' | 'production' | 'edit' | 'review';

export type Project = {
   id: string;
   title: string;
   mode: ProjectMode;
   stage: ProjectStage;
   format: string;
   language: string;
   thumb: string;
   ratio: MediaRatio;
   updatedAt: string; // ISO date, demo
   nextStep: string;
   brief: {
      audience: string;
      format: string;
      length: string;
      language: string;
      mood: string;
      budget: string;
      boundaries: string;
   };
   /** set on M1b fixtures only */
   demo?: true;
};

export type Source = {
   id: string;
   title: string;
   url: string;
   observedAt: string; // ISO datetime
   provenance: string;
   metric?: { label: string; value?: number; unit?: string; denominator?: string };
   /** set on M1b fixtures only */
   demo?: true;
};

export type IdeaLane = 'trend' | 'original' | 'experimental';
export type IdeaStatus = 'new' | 'saved' | 'rejected';

export type Idea = {
   id: string;
   title: string;
   lane: IdeaLane;
   medium: 'short' | 'long' | 'vertical';
   status: IdeaStatus;
   pinned: boolean;
   thumb: string;
   ratio: MediaRatio;
   whyInteresting: string;
   signal?: string;
   audienceHypothesis?: string;
   commercialEvidence?: string;
   originality: string;
   alternatives: string[];
   sources: Source[];
   tags: string[];
   /** set on M1b fixtures only */
   demo?: true;
};

export type Candidate = {
   id: string;
   provider: string;
   mode: 'manual' | 'adapter';
   thumb: string;
   prompt: string;
   cost?: { amount: number; currency: string };
   note?: string;
};

export type Shot = {
   id: string;
   projectId: string;
   title: string;
   purpose: string;
   durationSec: number;
   framing: string;
   motion: string;
   lighting: string;
   audio: string;
   sourceType: 'A-roll' | 'B-roll' | '생성형' | '화면 녹화';
   references: string[];
   prompt: string;
   status: Status;
   thumb?: string;
   candidates: Candidate[];
   approvedCandidateId?: string;
   /** set on M1b fixtures only */
   demo?: true;
};

export type AssetKind = 'image' | 'video' | 'audio';
export type AssetStatus = 'ok' | 'missing' | 'processing';

export type Asset = {
   id: string;
   name: string;
   kind: AssetKind;
   status: AssetStatus;
   thumb?: string;
   src?: string;
   ratio: MediaRatio;
   width?: number;
   height?: number;
   durationSec?: number;
   codec?: string;
   sizeBytes: number;
   hash: string;
   tags: string[];
   rights: string;
   duplicateCount?: number;
   parentId?: string;
   linkedProjects: string[];
   importedAt: string;
   /** set on M1b fixtures only */
   demo?: true;
};
