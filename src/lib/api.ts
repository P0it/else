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

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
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
};

export const ACTIVE_JOB: JobStatus[] = ['queued', 'running', 'waiting_user'];
export const assetThumbUrl = (id: string) => `/api/assets/${id}/thumb`;
export const assetMediaUrl = (id: string) => `/api/assets/${id}/media`;
