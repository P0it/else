import { setApiFetch } from '@/lib/api';

type Handler = (body: unknown) => { status?: number; body: unknown };
export type Routes = Record<string, Handler | unknown>;

/** Install a fake transport for `/api/*` keyed by "METHOD /path" (query string ignored). */
export function fakeApi(routes: Routes) {
   const calls: { key: string; body: unknown }[] = [];
   setApiFetch(async (input, init) => {
      const url = new URL(String(input), 'http://127.0.0.1');
      const key = `${init?.method ?? 'GET'} ${url.pathname}`;
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ key, body });
      const r = routes[key];
      if (r === undefined) return new Response(JSON.stringify({ code: 'NOT_MOCKED', message: key }), { status: 500 });
      const out = typeof r === 'function' ? (r as Handler)(body) : { body: r };
      return new Response(JSON.stringify(out.body), { status: out.status ?? 200, headers: { 'content-type': 'application/json' } });
   });
   return calls;
}

export const EMPTY_API: Routes = {
   'GET /api/jobs': { jobs: [] },
   'GET /api/assets': { assets: [] },
   'GET /api/ideas': { ideas: [] },
   'GET /api/projects': { projects: [] },
   'GET /api/backups': { backups: [], folder: 'D:\\else-workspace\\backups' },
   'GET /api/settings': { workspace: 'D:\\else-workspace', approvedRoots: [], warnings: [] },
   'GET /api/tools': { ffmpeg: { status: 'missing' }, ffprobe: { status: 'missing' }, claude: { status: 'missing' }, checkedAt: '' },
};
