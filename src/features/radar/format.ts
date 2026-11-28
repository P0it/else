/** Deterministic date formatting (no Intl locale drift between machines / snapshots). */
export function formatObserved(iso: string) {
   const d = iso.slice(0, 10);
   const t = iso.length > 10 ? iso.slice(11, 16) : '';
   return t ? `${d} ${t}` : d;
}
