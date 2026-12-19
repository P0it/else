import { execFile } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const FFMPEG_INSTALL_HINT = process.platform === 'win32' ? 'winget install Gyan.FFmpeg' : process.platform === 'darwin' ? 'brew install ffmpeg' : '패키지 관리자로 ffmpeg 설치';

export type ToolStatus = { status: 'ok' | 'missing' | 'error'; path?: string; version?: string; hint?: string };
export type ClaudeStatus = { status: 'logged_in' | 'logged_out' | 'missing' | 'error'; plan?: string; method?: string };
export type Tools = { ffmpeg: ToolStatus; ffprobe: ToolStatus; claude: ClaudeStatus; checkedAt: string };

type DetectOptions = {
   env?: NodeJS.ProcessEnv;
   /** Root of winget packages; null disables the winget fallback. */
   wingetRoot?: string | null;
   /** Command line used to query the official Claude CLI; null = treat as not installed. */
   claudeCommand?: string | null;
};

const exe = (name: string) => (process.platform === 'win32' ? `${name}.exe` : name);

function run(file: string, args: string[], timeout = 6000): Promise<string> {
   return new Promise((resolve, reject) => {
      execFile(file, args, { timeout, windowsHide: true, maxBuffer: 1024 * 1024 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))));
   });
}

function findOnPath(name: string, env: NodeJS.ProcessEnv) {
   const dirs = (env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean);
   for (const d of dirs) {
      const p = path.join(d, exe(name));
      if (existsSync(p)) return p;
   }
   return undefined;
}

function findInWinget(name: string, wingetRoot: string | null | undefined) {
   const base = wingetRoot === undefined ? path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages') : wingetRoot;
   if (!base || !existsSync(base)) return undefined;
   for (const pkg of readdirSync(base).filter((n) => n.startsWith('Gyan.FFmpeg'))) {
      for (const build of readdirSync(path.join(base, pkg))) {
         const p = path.join(base, pkg, build, 'bin', exe(name));
         if (existsSync(p)) return p;
      }
   }
   return undefined;
}

export function locateTool(name: 'ffmpeg' | 'ffprobe', env: NodeJS.ProcessEnv = process.env, wingetRoot?: string | null) {
   const override = name === 'ffmpeg' ? env.FFMPEG_PATH : env.FFPROBE_PATH;
   if (override) return existsSync(override) ? override : undefined;
   return findOnPath(name, env) ?? findInWinget(name, wingetRoot);
}

async function probeTool(name: 'ffmpeg' | 'ffprobe', env: NodeJS.ProcessEnv, wingetRoot?: string | null): Promise<ToolStatus> {
   const p = locateTool(name, env, wingetRoot);
   if (!p) return { status: 'missing', hint: `FFmpeg가 없습니다. 설치: ${FFMPEG_INSTALL_HINT}` };
   try {
      const out = await run(p, ['-hide_banner', '-version']);
      const version = out.split(/\r?\n/)[0].match(/version\s+(\S+)/)?.[1];
      return { status: 'ok', path: p, version };
   } catch {
      return { status: 'error', path: p, hint: '실행에 실패했습니다' };
   }
}

/**
 * Official Claude CLI status. Only logged-in state and plan are exposed — never the account email or org.
 * On Windows the CLI is a .cmd shim, which Node can only run through cmd.exe; the command string is a constant.
 */
async function probeClaude(command: string | null | undefined): Promise<ClaudeStatus> {
   if (command === null) return { status: 'missing' };
   const cmd = command ?? 'claude auth status';
   try {
      const out =
         process.platform === 'win32' ? await run('cmd.exe', ['/d', '/s', '/c', cmd], 10000) : await run('/bin/sh', ['-c', cmd], 10000);
      const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)) as Record<string, unknown>;
      const plan = typeof json.subscriptionType === 'string' ? json.subscriptionType : undefined;
      const method = typeof json.authMethod === 'string' ? json.authMethod : undefined;
      return json.loggedIn ? { status: 'logged_in', plan, method } : { status: 'logged_out' };
   } catch (e) {
      const code = (e as { code?: unknown }).code;
      return code === 'ENOENT' || code === 1 ? { status: 'missing' } : { status: 'error' };
   }
}

export async function detectTools(opts: DetectOptions = {}): Promise<Tools> {
   const env = opts.env ?? process.env;
   const [ffmpeg, ffprobe, claude] = await Promise.all([
      probeTool('ffmpeg', env, opts.wingetRoot),
      probeTool('ffprobe', env, opts.wingetRoot),
      probeClaude(opts.claudeCommand),
   ]);
   return { ffmpeg, ffprobe, claude, checkedAt: new Date().toISOString() };
}

/** 60-second cache so the Settings screen doesn't spawn processes on every render. */
export function createToolsCache(opts: DetectOptions = {}, ttlMs = 60_000) {
   let cached: { at: number; value: Promise<Tools> } | undefined;
   return (force = false) => {
      if (force || !cached || Date.now() - cached.at > ttlMs) cached = { at: Date.now(), value: detectTools(opts) };
      return cached.value;
   };
}
