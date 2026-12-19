// Starts web + API for Playwright on isolated ports with a fresh temp workspace.
// Never touches the owner's real workspace (D:\else-workspace).
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve('test-results', 'e2e-env');
const workspace = path.join(root, 'workspace');
const media = path.join(root, 'media');
rmSync(root, { recursive: true, force: true });
mkdirSync(path.join(media, 'trip'), { recursive: true });
copyFileSync('public/demo-media/clip-rain-city.mp4', path.join(media, 'trip', 'clip-rain-city.mp4'));
copyFileSync('public/demo-media/rain-city.jpg', path.join(media, 'trip', 'rain-city.jpg'));
copyFileSync('public/demo-media/clip-rain-city.mp4', path.join(media, 'trip', 'clip-copy.mp4')); // byte-identical duplicate
// M3a edit flow sources (different bytes from trip/, so they never dedupe against the import spec)
mkdirSync(path.join(media, 'edit'), { recursive: true });
copyFileSync('public/demo-media/clip-neon-alley.mp4', path.join(media, 'edit', 'neon-alley.mp4'));
copyFileSync('public/demo-media/neon-alley.jpg', path.join(media, 'edit', 'neon-still.jpg'));
// 6 s talk with a 2 s pause (tone, quiet from 2 to 4 s, tone) for silence cuts
execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25:d=6', '-f', 'lavfi', '-i', "sine=f=330:d=6,volume='if(between(t,2,4),0,0.5)':eval=frame", '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(media, 'edit', 'talk-pause.mp4')]);
// M3d sound sources: a narration recording (synthetic voice fixture) and 12 s of "music" (a soft tone made by FFmpeg)
mkdirSync(path.join(media, 'audio'), { recursive: true });
copyFileSync('tests/fixtures/speech-en.wav', path.join(media, 'audio', 'narration-en.wav'));
execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=220:d=12', '-af', 'volume=-18dB', '-c:a', 'libmp3lame', '-b:a', '96k', path.join(media, 'audio', 'music-tone.mp3')]);

const env = {
   ...process.env,
   ELSE_WEB_PORT: '5183',
   ELSE_API_PORT: '5184',
   ELSE_WORKSPACE: workspace,
   ELSE_ROOTS: media,
   // separate dep-optimizer cache so it can run next to the owner's pnpm dev
   ELSE_VITE_CACHE: 'node_modules/.vite-e2e',
   // deterministic demo agent: e2e never calls the real model or spends subscription usage
   ELSE_AGENT_FAKE: '1',
};
// pnpm is a .cmd shim on Windows, so it needs a shell; the command line is a constant.
const child = spawn('pnpm dev:e2e', { env, stdio: 'inherit', shell: true });
const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
