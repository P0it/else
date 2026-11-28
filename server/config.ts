import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type ServerConfig = {
   workspace: string;
   host: '127.0.0.1';
   port: number;
   allowedOrigins: string[];
   defaultRoots: string[];
};

/** Platform defaults for the approved roots seeded on first boot (editable in Settings). */
export function defaultRootsFor(platform: NodeJS.Platform, home: string): string[] {
   if (platform === 'win32') return [path.join(home, 'Videos'), path.join(home, 'OneDrive', '사진')]; // owner decision 2026-11-28
   if (platform === 'darwin') return [path.join(home, 'Movies'), path.join(home, 'Pictures')];
   return [path.join(home, 'Videos'), path.join(home, 'Pictures')];
}

/** Default workspace = `<project>/workspace` (git-ignored), owner request 2026-11-29. Overridable with ELSE_WORKSPACE. */
export const DEFAULT_WORKSPACE = fileURLToPath(new URL('../workspace', import.meta.url));

export function loadConfig(env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): ServerConfig {
   const port = Number(env.ELSE_API_PORT ?? 5174);
   const webPort = Number(env.ELSE_WEB_PORT ?? 5173);
   const home = os.homedir();
   const defaultRoots = env.ELSE_ROOTS ? env.ELSE_ROOTS.split(path.delimiter).filter(Boolean) : defaultRootsFor(platform, home);
   return {
      workspace: env.ELSE_WORKSPACE ?? DEFAULT_WORKSPACE,
      host: '127.0.0.1',
      port,
      allowedOrigins: [`http://127.0.0.1:${webPort}`, `http://localhost:${webPort}`, `http://127.0.0.1:${port}`, `http://localhost:${port}`],
      defaultRoots,
   };
}
