import type { Idea, Project, Shot } from '@/lib/api';

const T = '2026-11-28T10:00:00.000Z';
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const idea = (n: number, over: Partial<Idea> = {}): Idea => ({
   id: uuid(n),
   title: `아이디어 ${n}`,
   lane: 'original',
   medium: 'short',
   status: 'new',
   pinned: false,
   why: '',
   signal: null,
   audienceHypothesis: null,
   commercialEvidence: null,
   originality: '',
   alternatives: [],
   tags: [],
   coverAssetId: null,
   projectId: null,
   sources: [],
   createdAt: T,
   updatedAt: T,
   ...over,
});

export const project = (n: number, over: Partial<Project> = {}): Project => ({
   id: uuid(100 + n),
   title: `프로젝트 ${n}`,
   mode: 'raw',
   stage: 'brief',
   format: '',
   language: '',
   nextStep: '',
   brief: {},
   hooks: [],
   coverAssetId: null,
   ideaId: null,
   assets: [],
   shotCount: 0,
   createdAt: T,
   updatedAt: T,
   ...over,
});

export const shot = (n: number, projectId: string, over: Partial<Shot> = {}): Shot => ({
   id: uuid(200 + n),
   projectId,
   position: n - 1,
   title: `샷 ${n}`,
   purpose: '',
   durationSec: 5,
   framing: '',
   motion: '',
   lighting: '',
   audio: '',
   sourceType: 'B-roll',
   references: [],
   prompt: `prompt ${n}`,
   status: 'planned',
   approvedCandidateId: null,
   candidates: [],
   updatedAt: T,
   ...over,
});
