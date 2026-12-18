/** Timestamp safe for file and folder names (UTC, no colons). */
export const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

/** Folder-safe slug that keeps Korean letters (strips Windows-reserved and control characters). */
// eslint-disable-next-line no-control-regex
export const slug = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';
