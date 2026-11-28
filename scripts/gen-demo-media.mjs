// Generates abstract DEMO media into public/demo-media with local FFmpeg only (no network, no third-party imagery).
// Usage: node scripts/gen-demo-media.mjs  (FFMPEG env var or ffmpeg on PATH; falls back to the winget install path)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function findFfmpeg() {
   if (process.env.FFMPEG) return process.env.FFMPEG;
   try {
      execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
      return 'ffmpeg';
   } catch {
      /* not on PATH */
   }
   const base = path.join(os.homedir(), 'AppData/Local/Microsoft/WinGet/Packages');
   if (existsSync(base)) {
      for (const d of readdirSync(base).filter((n) => n.startsWith('Gyan.FFmpeg'))) {
         for (const v of readdirSync(path.join(base, d))) {
            const p = path.join(base, d, v, 'bin', 'ffmpeg.exe');
            if (existsSync(p)) return p;
         }
      }
   }
   throw new Error('ffmpeg not found. Install with: winget install Gyan.FFmpeg');
}

const FF = findFfmpeg();
const OUT = 'public/demo-media';
mkdirSync(OUT, { recursive: true });

// [name, w, h, c0, c1, c2, type, seed]
const STILLS = [
   ['rain-city', 640, 360, '0x0b1026', '0x2a3d7a', '0xa8b4ff', 'radial', 1],
   ['dawn-market', 640, 360, '0x2b0f0e', '0xc2543a', '0xf1c27d', 'linear', 2],
   ['sky-blue', 640, 360, '0x0a1f3a', '0x3c7fd1', '0xd8ecff', 'linear', 3],
   ['neon-alley', 640, 360, '0x12001f', '0x7a1fa2', '0x23d5ab', 'radial', 4],
   ['forest-fog', 640, 360, '0x0c1a12', '0x2f5d43', '0xc9d8c5', 'radial', 5],
   ['desert-noon', 640, 360, '0x3a2412', '0xd99a4e', '0xfbe7c6', 'linear', 6],
   ['night-train', 640, 360, '0x05060a', '0x1d2b4f', '0xe2b45a', 'linear', 7],
   ['ocean-deep', 640, 360, '0x020c1b', '0x0d4e7a', '0x63c2c8', 'radial', 8],
   ['studio-gray', 640, 360, '0x121214', '0x3a3d45', '0xf1f1ef', 'linear', 9],
   ['vertical-bloom', 360, 640, '0x1a0b1f', '0xb84a7e', '0xffd3e2', 'radial', 10],
   ['vertical-tide', 360, 640, '0x04121f', '0x2d6c9e', '0xa8e1ff', 'linear', 11],
   ['square-ember', 480, 480, '0x1c0703', '0xd2452b', '0xffc56b', 'radial', 12],
];

function run(args) {
   execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

for (const [name, w, h, c0, c1, c2, type, seed] of STILLS) {
   const src = `gradients=s=${w}x${h}:c0=${c0}:c1=${c1}:c2=${c2}:n=3:type=${type}:seed=${seed}:speed=0.01`;
   run(['-f', 'lavfi', '-i', src, '-vf', 'noise=alls=6:allf=t,vignette=PI/5', '-frames:v', '1', '-q:v', '4', `${OUT}/${name}.jpg`]);
}

// Two short clips for real playback in previews (4s, H.264, no audio).
const CLIPS = [
   ['clip-rain-city', '0x0b1026', '0x2a3d7a', '0xa8b4ff', 'radial', 21],
   ['clip-neon-alley', '0x12001f', '0x7a1fa2', '0x23d5ab', 'radial', 22],
];
for (const [name, c0, c1, c2, type, seed] of CLIPS) {
   const src = `gradients=s=640x360:r=24:d=4:c0=${c0}:c1=${c1}:c2=${c2}:n=3:type=${type}:seed=${seed}:speed=0.02`;
   run(['-f', 'lavfi', '-i', src, '-vf', 'noise=alls=5:allf=t,vignette=PI/5,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-movflags', '+faststart', `${OUT}/${name}.mp4`]);
   run(['-i', `${OUT}/${name}.mp4`, '-frames:v', '1', '-q:v', '4', `${OUT}/${name}.jpg`]);
}

console.log(`demo media written to ${OUT} using ${FF}`);
