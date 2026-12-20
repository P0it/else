import { spawn } from 'node:child_process';

export type RunResult = { code: number | null; stdout: string; stderr: string };

/**
 * Spawn a fixed binary with an argument array (never a shell). Aborting `signal` kills the child.
 * Rejects on non-zero exit, spawn failure or abort.
 */
export function runProcess(
   file: string,
   args: string[],
   opts: { signal: AbortSignal; onSpawn?: (pid: number) => void; onStdoutLine?: (line: string) => void; timeoutMs?: number; maxBuffer?: number; env?: NodeJS.ProcessEnv }
): Promise<RunResult> {
   return new Promise((resolve, reject) => {
      if (opts.signal.aborted) return reject(new DOMException('aborted', 'AbortError'));
      const child = spawn(file, args, { signal: opts.signal, windowsHide: true, shell: false, timeout: opts.timeoutMs, env: opts.env });
      const max = opts.maxBuffer ?? 1024 * 1024;
      let stdout = '';
      let stderr = '';
      let partial = '';
      if (child.pid) opts.onSpawn?.(child.pid);
      child.stdout.on('data', (d: Buffer) => {
         const s = d.toString();
         if (stdout.length < max) stdout += s;
         if (opts.onStdoutLine) {
            const lines = (partial + s).split(/\r?\n/);
            partial = lines.pop() ?? '';
            lines.forEach((l) => l && opts.onStdoutLine!(l));
         }
      });
      child.stderr.on('data', (d: Buffer) => {
         if (stderr.length < max) stderr += d.toString();
      });
      child.on('error', reject);
      child.on('close', (code) => {
         if (opts.signal.aborted) return reject(new DOMException('aborted', 'AbortError'));
         if (code === 0) resolve({ code, stdout, stderr });
         // stdout/stderr ride along so callers whose tools report errors as JSON on stdout can read them
         else reject(Object.assign(new Error(`${file.split(/[\\/]/).pop()} exited with code ${code}: ${stderr.trim().split(/\r?\n/).slice(-1)[0] ?? ''}`), { code, stdout, stderr }));
      });
   });
}
