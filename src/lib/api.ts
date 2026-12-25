/** Typed client for the local else. API (same-origin `/api`, proxied by Vite in dev). */

export class ApiError extends Error {
   constructor(
      public status: number,
      public code: string,
      message: string
   ) {
      super(message);
      this.name = 'ApiError';
   }
}

type Fetch = typeof fetch;
let fetchImpl: Fetch = (...a) => fetch(...a);
/** Tests swap the transport; production uses window.fetch. */
export function setApiFetch(f: Fetch) {
   fetchImpl = f;
}

export async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
   let res: Response;
   try {
      res = await fetchImpl(url, {
         method,
         headers: body === undefined ? undefined : { 'content-type': 'application/json' },
         body: body === undefined ? undefined : JSON.stringify(body),
      });
   } catch {
      throw new ApiError(0, 'UNREACHABLE', '로컬 서버에 연결할 수 없습니다');
   }
   const text = await res.text();
   const data = text ? JSON.parse(text) : null;
   if (!res.ok) throw new ApiError(res.status, data?.code ?? 'ERROR', data?.message ?? `요청 실패 (${res.status})`);
   return data as T;
}

// ---- types mirrored from server/ (kept small and explicit) ----
export type ApprovedRoot = { path: string; exists: boolean };
export type Settings = { workspace: string; approvedRoots: ApprovedRoot[]; warnings: string[] };
export type ToolStatus = { status: 'ok' | 'missing' | 'error'; path?: string; version?: string; hint?: string };
export type Tools = {
   ffmpeg: ToolStatus;
   ffprobe: ToolStatus;
   claude: { status: 'logged_in' | 'logged_out' | 'missing' | 'error'; plan?: string; method?: string };
   checkedAt: string;
};
export type JobStatus = 'queued' | 'running' | 'waiting_user' | 'succeeded' | 'failed' | 'canceled' | 'interrupted';
export type JobEvent = { id: number; at: string; level: 'info' | 'warn' | 'error'; message: string };
export type Job = {
   id: string;
   type: string;
   status: JobStatus;
   input: unknown;
   output: unknown;
   error: string | null;
   progress: number | null;
   attempt: number;
   parentId: string | null;
   createdAt: string;
   startedAt: string | null;
   finishedAt: string | null;
};
export type JobDetail = Job & { events: JobEvent[] };
export type FsEntry = { name: string; path: string; kind: 'dir' | 'file'; mediaKind?: 'image' | 'video' | 'audio'; size?: number };
export type FsListing = { path: string | null; parent: string | null; entries: FsEntry[]; truncated?: boolean };
export type Asset = {
   id: string;
   name: string;
   path: string;
   hashPrefix: string;
   kind: 'image' | 'video' | 'audio';
   status: 'ok' | 'missing';
   sizeBytes: number;
   width?: number;
   height?: number;
   durationSec?: number;
   codec?: string;
   fps?: number;
   audioCodec?: string;
   hasThumb: boolean;
   tags: string[];
   rights: string;
   parentId?: string;
   duplicatePaths: string[];
   importedAt: string;
};
export type ImportResult = { jobId: string; accepted: number; rejected: { path: string; code: string }[] };
/** Output of an assets.import job. */
export type ImportSummary = { imported: number; duplicates: number; skipped: number; failed: number; assetIds?: string[] };
/** A dropped file: either queued for import, or already in the library (same bytes). */
export type UploadResult = ImportResult | { duplicate: true; assetId: string };

/**
 * Uploads one file's bytes (no local path exists in a browser). XHR rather than fetch because only XHR reports
 * real upload progress. The server copies it into workspace/uploads and imports it from there.
 */
export function uploadAsset(file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<UploadResult> {
   return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/assets/upload');
      xhr.setRequestHeader('content-type', 'application/octet-stream');
      xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));
      xhr.upload.onprogress = (e) => {
         if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
         let data: { code?: string; message?: string } | null = null;
         try {
            data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
         } catch {
            data = null;
         }
         if (xhr.status >= 200 && xhr.status < 300) resolve(data as UploadResult);
         else reject(new ApiError(xhr.status, data?.code ?? 'ERROR', data?.message ?? `올리기 실패 (${xhr.status})`));
      };
      xhr.onerror = () => reject(new ApiError(0, 'UNREACHABLE', '로컬 서버에 연결할 수 없습니다'));
      xhr.onabort = () => reject(new DOMException('aborted', 'AbortError'));
      signal?.addEventListener('abort', () => xhr.abort(), { once: true });
      xhr.send(file);
   });
}

export type IdeaLane = 'trend' | 'original' | 'experimental';
export type IdeaMedium = 'short' | 'long' | 'vertical';
export type IdeaStatus = 'new' | 'saved' | 'rejected';
export type Source = {
   id: string;
   title: string;
   url: string;
   observedAt: string;
   provenance: string;
   metric: { label: string; value: number | null; unit: string | null; denominator: string | null } | null;
};
export type Idea = {
   id: string;
   title: string;
   lane: IdeaLane;
   medium: IdeaMedium;
   status: IdeaStatus;
   pinned: boolean;
   why: string;
   signal: string | null;
   audienceHypothesis: string | null;
   commercialEvidence: string | null;
   originality: string;
   alternatives: string[];
   tags: string[];
   coverAssetId: string | null;
   projectId: string | null;
   sources: Source[];
   createdAt: string;
   updatedAt: string;
};
export type IdeaPatch = Partial<Omit<Idea, 'id' | 'sources' | 'projectId' | 'createdAt' | 'updatedAt'>>;
export type NewSource = { title: string; url: string; observedAt: string; provenance: string; metric?: { label: string; value?: number | null; unit?: string; denominator?: string } };

export type ProjectStage = 'brief' | 'script' | 'storyboard' | 'production' | 'edit' | 'review';
export type ProjectMode = 'idea' | 'raw';
export type Brief = Partial<Record<'audience' | 'format' | 'length' | 'language' | 'mood' | 'budget' | 'boundaries' | 'reference', string>>;
export type Hook = { id: 'A' | 'B' | 'C'; text: string };
export type Project = {
   id: string;
   title: string;
   mode: ProjectMode;
   stage: ProjectStage;
   format: string;
   language: string;
   nextStep: string;
   brief: Brief;
   hooks: Hook[];
   coverAssetId: string | null;
   ideaId: string | null;
   assets: { id: string; role: string }[];
   shotCount: number;
   createdAt: string;
   updatedAt: string;
};
export type ProjectPatch = Partial<Pick<Project, 'title' | 'stage' | 'format' | 'language' | 'nextStep' | 'brief' | 'hooks' | 'coverAssetId'>>;
export type ScriptVersion = { id: string; projectId: string; parentId: string | null; number: number; label: string; text: string; note: string; approved: boolean; createdAt: string };
export type ShotSourceType = 'A-roll' | 'B-roll' | '생성형' | '화면 녹화';
export type ShotStatus = 'planned' | 'ready' | 'waiting' | 'imported' | 'approved' | 'failed';
export type Candidate = { id: string; assetId: string | null; provider: string; mode: 'manual' | 'adapter'; prompt: string; cost: { amount: number; currency: string } | null; note: string; createdAt: string };
export type Shot = {
   id: string;
   projectId: string;
   position: number;
   title: string;
   purpose: string;
   durationSec: number;
   framing: string;
   motion: string;
   lighting: string;
   audio: string;
   sourceType: ShotSourceType;
   references: string[];
   prompt: string;
   status: ShotStatus;
   approvedCandidateId: string | null;
   candidates: Candidate[];
   updatedAt: string;
};
export type ShotPatch = Partial<Pick<Shot, 'title' | 'purpose' | 'durationSec' | 'framing' | 'motion' | 'lighting' | 'audio' | 'sourceType' | 'references' | 'prompt' | 'status'>>;

export type EditClip = { id: string; assetId: string; inSec: number; outSec: number };
export type Caption = { id: string; startSec: number; endSec: number; text: string };
export type AudioRole = 'voice' | 'music';
export type AudioTrack = { id: string; assetId: string; role: AudioRole; startSec: number; inSec: number; outSec: number; gainDb: number };
export type AudioMix = { originalGainDb: number; ducking: boolean };
export type TtsVoice = { id: string; language: string };
export type VoiceStatus = { engine: { id: string; label: string } | null; voices: TtsVoice[] };
export type EditVersion = {
   id: string;
   projectId: string;
   parentId: string | null;
   number: number;
   label: string;
   clips: EditClip[];
   captions: Caption[];
   audio: AudioTrack[];
   mix: AudioMix;
   note: string;
   createdAt: string;
};
export type RenderLoudness = 'off' | 'platform';
export type AsrStatus = { available: boolean; model: string | null; folder: string };
export type CaptionLanguage = 'ko' | 'en' | 'auto';
export type RenderPresetId = '16:9-1080' | '16:9-720' | '9:16-1080' | '9:16-720';
export type RenderFit = 'contain' | 'cover';
export type PreviewAspect = '16:9' | '9:16';
/** The current (possibly unsaved) edit plus output options, as sent for a low-resolution preview. */
export type PreviewRequest = { clips: EditClip[]; captions: Caption[]; audio: AudioTrack[]; mix: AudioMix; aspect: PreviewAspect; fit: RenderFit; burnCaptions: boolean; loudness: RenderLoudness };
/** edit.silence job output: quiet stretches on the saved version's output timeline. */
export type SilenceProposal = { editVersionId: string; noiseDb: number; minSec: number; totalSec: number; silences: { startSec: number; endSec: number }[] };
export type PreviewStart = { key: string; ready: boolean; jobId?: string };
export type Render = {
   id: string;
   projectId: string;
   editVersionId: string;
   editVersionLabel: string | null;
   jobId: string | null;
   preset: RenderPresetId;
   fit: RenderFit;
   file: string;
   width: number;
   height: number;
   durationSec: number;
   sizeBytes: number;
   createdAt: string;
   captionsBurned: boolean;
   loudness: RenderLoudness;
   approvedAt: string | null;
   approval: { checklist: ApprovalChecklist; note: string } | null;
   needsReapproval: boolean;
};
export type ApprovalChecklist = { quality: boolean; identity: boolean; rights: boolean; facts: boolean; disclosure: boolean };
export type ReviewNote = { id: string; renderId: string; atSec: number; text: string; createdAt: string };
export type ExportRecord = { id: string; projectId: string; renderId: string; editVersionId: string; jobId: string | null; folder: string; file: string; sha256: string; sizeBytes: number; createdAt: string };
export type ExportTarget = { id: string; label: string; path: string };

export const api = {
   settings: () => request<Settings>('GET', '/api/settings'),
   addRoot: (path: string) => request<{ approvedRoots: string[] }>('POST', '/api/settings/roots', { path }),
   removeRoot: (path: string) => request<{ approvedRoots: string[] }>('DELETE', '/api/settings/roots', { path }),
   tools: (refresh = false) => request<Tools>('GET', `/api/tools${refresh ? '?refresh=1' : ''}`),
   fsList: (path?: string) => request<FsListing>('GET', `/api/fs/list${path ? `?path=${encodeURIComponent(path)}` : ''}`),
   jobs: (limit = 50) => request<{ jobs: Job[] }>('GET', `/api/jobs?limit=${limit}`),
   job: (id: string) => request<JobDetail>('GET', `/api/jobs/${id}`),
   createJob: (type: 'tools.selftest') => request<JobDetail>('POST', '/api/jobs', { type }),
   assets: () => request<{ assets: Asset[] }>('GET', '/api/assets'),
   importAssets: (paths: string[]) => request<ImportResult>('POST', '/api/assets/import', { paths }),
   relinkAsset: (id: string, path: string) => request<Asset>('POST', `/api/assets/${id}/relink`, { path }),
   removeAsset: (id: string) => request<{ ok: true; originalKept: string }>('DELETE', `/api/assets/${id}`),
   cancelJob: (id: string) => request<JobDetail>('POST', `/api/jobs/${id}/cancel`, {}),
   retryJob: (id: string) => request<JobDetail>('POST', `/api/jobs/${id}/retry`, {}),

   ideas: () => request<{ ideas: Idea[] }>('GET', '/api/ideas'),
   createIdea: (input: IdeaPatch & { title: string; lane: IdeaLane }) => request<Idea>('POST', '/api/ideas', input),
   updateIdea: (id: string, patch: IdeaPatch) => request<Idea>('PATCH', `/api/ideas/${id}`, patch),
   deleteIdea: (id: string) => request<{ ok: true }>('DELETE', `/api/ideas/${id}`),
   addSource: (ideaId: string, s: NewSource) => request<Source>('POST', `/api/ideas/${ideaId}/sources`, s),
   deleteSource: (id: string) => request<{ ok: true }>('DELETE', `/api/sources/${id}`),
   promoteIdea: (id: string, mode: ProjectMode) => request<Project>('POST', `/api/ideas/${id}/promote`, { mode }),

   projects: () => request<{ projects: Project[] }>('GET', '/api/projects'),
   project: (id: string) => request<Project>('GET', `/api/projects/${id}`),
   createProject: (input: { title: string; mode: ProjectMode }) => request<Project>('POST', '/api/projects', input),
   updateProject: (id: string, patch: ProjectPatch) => request<Project>('PATCH', `/api/projects/${id}`, patch),
   linkAsset: (projectId: string, assetId: string, role?: string) => request<Project>('POST', `/api/projects/${projectId}/assets`, { assetId, role }),
   unlinkAsset: (projectId: string, assetId: string) => request<{ ok: true }>('DELETE', `/api/projects/${projectId}/assets/${assetId}`),

   scripts: (projectId: string) => request<{ versions: ScriptVersion[] }>('GET', `/api/projects/${projectId}/scripts`),
   createScript: (projectId: string, input: { text: string; note?: string; parentId?: string }) => request<ScriptVersion>('POST', `/api/projects/${projectId}/scripts`, input),
   approveScript: (id: string) => request<ScriptVersion>('POST', `/api/scripts/${id}/approve`, {}),

   shots: (projectId: string) => request<{ shots: Shot[] }>('GET', `/api/projects/${projectId}/shots`),
   createShot: (projectId: string, input: ShotPatch & { title: string }) => request<Shot>('POST', `/api/projects/${projectId}/shots`, input),
   updateShot: (id: string, patch: ShotPatch) => request<Shot>('PATCH', `/api/shots/${id}`, patch),
   deleteShot: (id: string) => request<{ ok: true }>('DELETE', `/api/shots/${id}`),
   reorderShots: (projectId: string, ids: string[]) => request<{ shots: Shot[] }>('POST', `/api/projects/${projectId}/shots/reorder`, { ids }),
   addCandidate: (shotId: string, input: { provider: string; prompt?: string; assetId?: string | null; note?: string }) => request<Candidate>('POST', `/api/shots/${shotId}/candidates`, input),
   approveCandidate: (shotId: string, candidateId: string) => request<Shot>('POST', `/api/shots/${shotId}/approve`, { candidateId }),

   exportProject: (id: string) => request<{ folder: string; files: string[] }>('POST', `/api/projects/${id}/export`, {}),
   backup: () => request<{ file: string; sizeBytes: number }>('POST', '/api/backups', {}),
   backups: () => request<{ backups: { name: string; sizeBytes: number; createdAt: string }[]; folder: string }>('GET', '/api/backups'),

   edits: (projectId: string) => request<{ versions: EditVersion[] }>('GET', `/api/projects/${projectId}/edits`),
   createEdit: (projectId: string, input: { clips: EditClip[]; captions?: Caption[]; audio?: AudioTrack[]; mix?: AudioMix; note?: string; parentId?: string | null }) => request<EditVersion>('POST', `/api/projects/${projectId}/edits`, input),
   renders: (projectId: string) => request<{ renders: Render[]; jobs: Job[]; transcriptions?: Job[]; voiceJobs?: Job[]; silenceJobs?: Job[] }>('GET', `/api/projects/${projectId}/renders`),
   render: (projectId: string, input: { editVersionId: string; preset: RenderPresetId; fit: RenderFit; burnCaptions?: boolean; loudness?: RenderLoudness }) =>
      request<{ jobId: string }>('POST', `/api/projects/${projectId}/renders`, input),
   asr: () => request<AsrStatus>('GET', '/api/asr'),
   voices: () => request<VoiceStatus>('GET', '/api/voice'),
   makeVoice: (projectId: string, input: { text: string; voiceId: string; rate: number }) => request<{ jobId: string }>('POST', `/api/projects/${projectId}/voice`, input),
   preview: (projectId: string, input: PreviewRequest) => request<PreviewStart>('POST', `/api/projects/${projectId}/preview`, input),
   findSilence: (projectId: string, input: { editVersionId: string; minSec: number }) => request<{ jobId: string }>('POST', `/api/projects/${projectId}/silence`, input),
   transcribe: (projectId: string, input: { editVersionId: string; language: CaptionLanguage }) => request<{ jobId: string }>('POST', `/api/projects/${projectId}/transcribe`, input),

   notes: (renderId: string) => request<{ notes: ReviewNote[] }>('GET', `/api/renders/${renderId}/notes`),
   addNote: (renderId: string, input: { atSec: number; text: string }) => request<ReviewNote>('POST', `/api/renders/${renderId}/notes`, input),
   deleteNote: (id: string) => request<{ ok: true }>('DELETE', `/api/notes/${id}`),
   approveRender: (renderId: string, input: { checklist: ApprovalChecklist; note?: string }) => request<Render>('POST', `/api/renders/${renderId}/approve`, input),
   revokeApproval: (renderId: string) => request<Render>('DELETE', `/api/renders/${renderId}/approval`),
   exports: (projectId: string) => request<{ exports: ExportRecord[]; jobs: Job[]; targets: ExportTarget[] }>('GET', `/api/projects/${projectId}/exports`),
   exportRender: (projectId: string, input: { renderId: string; target: string }) => request<{ jobId: string }>('POST', `/api/projects/${projectId}/exports`, input),
};

export const ACTIVE_JOB: JobStatus[] = ['queued', 'running', 'waiting_user'];
export const assetThumbUrl = (id: string) => `/api/assets/${id}/thumb`;
export const assetMediaUrl = (id: string) => `/api/assets/${id}/media`;
export const renderMediaUrl = (id: string) => `/api/renders/${id}/media`;
export const previewMediaUrl = (projectId: string, key: string) => `/api/projects/${projectId}/preview/${key}/media`;
