/** Shared, deterministic formatters (no locale drift between machines or screenshots). */
export function formatBytes(n: number) {
   if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`;
   if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
   return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function formatDuration(sec?: number) {
   if (sec === undefined || !Number.isFinite(sec)) return undefined;
   const m = Math.floor(sec / 60);
   const s = Math.round(sec % 60);
   return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Nearest supported frame ratio for a media item's pixel size. */
export function nearestRatio(w?: number, h?: number): '16/9' | '9/16' | '1/1' | '4/3' {
   if (!w || !h) return '16/9';
   const r = w / h;
   const options = [
      ['16/9', 16 / 9],
      ['4/3', 4 / 3],
      ['1/1', 1],
      ['9/16', 9 / 16],
   ] as const;
   return options.reduce((best, cur) => (Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best))[0];
}

/** 1.25 → "00:01.25" (mm:ss.cc on a timeline; deterministic, no locale). */
export function timecode(sec: number) {
   const m = Math.floor(sec / 60);
   const s = sec - m * 60;
   return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}
