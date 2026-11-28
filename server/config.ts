import os from 'node:os';
import path from 'node:path';

export type ServerConfig = {
   workspace: string;
   host: '127.0.0.1';
   port: number;
   allowedOrigins: string[];
   defaultRoots: string[];
};

/** Owner decisions 2026-11-28: workspace D:\else-workspace; roots Videos + OneDrive\사진 (env-overridable). */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
   const port = Number(env.ELSE_API_PORT ?? 5174);
   const webPort = Number(env.ELSE_WEB_PORT ?? 5173);
   const home = os.homedir();
   const defaultRoots = env.ELSE_ROOTS
      ? env.ELSE_ROOTS.split(path.delimiter).filter(Boolean)
      : [path.join(home, 'Videos'), path.join(home, 'OneDrive', '사진')];
   return {
      workspace: env.ELSE_WORKSPACE ?? (process.platform === 'win32' ? 'D:\\else-workspace' : path.join(home, 'else-workspace')),
      host: '127.0.0.1',
      port,
      allowedOrigins: [`http://127.0.0.1:${webPort}`, `http://localhost:${webPort}`, `http://127.0.0.1:${port}`, `http://localhost:${port}`],
      defaultRoots,
   };
}
