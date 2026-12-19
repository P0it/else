import type { JobHandler } from '../queue';
import { runProcess } from '../process';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';

/** tools.selftest — real local check that FFmpeg/ffprobe execute. No network, no files written. */
export function selftestHandler(env: NodeJS.ProcessEnv): JobHandler {
   return async ({ signal, log, progress }) => {
      const out: Record<string, string> = {};
      const names = ['ffmpeg', 'ffprobe'] as const;
      for (const [i, name] of names.entries()) {
         const bin = locateTool(name, env);
         if (!bin) throw new Error(`${name}를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);
         log('info', `${name} 실행: ${bin}`);
         const r = await runProcess(bin, ['-hide_banner', '-version'], { signal, timeoutMs: 15000 });
         const first = r.stdout.split(/\r?\n/)[0];
         log('info', first);
         out[name] = first.match(/version\s+(\S+)/)?.[1] ?? first;
         progress((i + 1) / names.length);
      }
      return out;
   };
}
