import { z } from 'zod';

/** Captions are timed on the edit's output timeline (not on source clips). */
export const CaptionSchema = z
   .object({
      id: z.string().min(1).max(64),
      startSec: z.number().finite().min(0),
      endSec: z.number().finite().positive(),
      text: z.string().trim().min(1).max(300),
   })
   .refine((c) => c.endSec - c.startSec >= 0.2 - 1e-9, { message: '자막은 0.2초 이상 보여야 합니다' });
export type Caption = z.infer<typeof CaptionSchema>;

/** Problems of a caption list against the edit length (empty = ok). */
export function validateCaptions(captions: Caption[], totalSec: number): string[] {
   const problems: string[] = [];
   captions.forEach((c, i) => {
      if (c.endSec > totalSec + 0.05) problems.push(`${i + 1}번 자막: 끝(${c.endSec.toFixed(2)}초)이 편집 길이(${totalSec.toFixed(2)}초)를 넘습니다`);
   });
   return problems;
}

/**
 * Escapes a path for use as a filter option value in an FFmpeg filtergraph (spawned without a shell):
 * forward slashes, and \ ' : escaped for both the option level and the graph level.
 */
export const ffFilterPath = (p: string) => p.replace(/\\/g, '/').replace(/'/g, "\\\\\\'").replace(/:/g, '\\\\:');

const assTime = (sec: number) => {
   const cs = Math.round(sec * 100);
   const h = Math.floor(cs / 360000);
   const m = Math.floor((cs % 360000) / 6000);
   const s = Math.floor((cs % 6000) / 100);
   return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
};
const srtTime = (sec: number) => {
   const ms = Math.round(sec * 1000);
   const p = (n: number, w = 2) => String(n).padStart(w, '0');
   return `${p(Math.floor(ms / 3600000))}:${p(Math.floor((ms % 3600000) / 60000))}:${p(Math.floor((ms % 60000) / 1000))},${p(ms % 1000, 3)}`;
};
const sorted = (c: Caption[]) => [...c].sort((a, b) => a.startSec - b.startSec);

/**
 * ASS subtitles sized to the output frame. Bold white text with a dark outline, bottom-centered.
 * Vertical (9:16) frames keep captions higher, clear of the platform's bottom UI.
 */
export function toAss(captions: Caption[], width: number, height: number) {
   const vertical = height > width;
   const fontSize = Math.round(vertical ? width * 0.058 : height * 0.055);
   const marginV = Math.round(height * (vertical ? 0.2 : 0.07));
   const marginH = Math.round(width * 0.06);
   const outline = Math.max(2, Math.round(fontSize * 0.08));
   // ASS text: braces start override blocks and newlines must be \N
   const text = (t: string) => t.replace(/[{}]/g, '').replace(/\r?\n/g, '\\N');
   return [
      '[Script Info]',
      'ScriptType: v4.00+',
      `PlayResX: ${width}`,
      `PlayResY: ${height}`,
      'WrapStyle: 0',
      'ScaledBorderAndShadow: yes',
      '',
      '[V4+ Styles]',
      'Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV',
      `Style: Default,Pretendard,${fontSize},&H00FFFFFF,&H00000000,&H80000000,-1,1,${outline},0,2,${marginH},${marginH},${marginV}`,
      '',
      '[Events]',
      'Format: Layer, Start, End, Style, Text',
      ...sorted(captions).map((c) => `Dialogue: 0,${assTime(c.startSec)},${assTime(c.endSec)},Default,${text(c.text)}`),
      '',
   ].join('\n');
}

export function toSrt(captions: Caption[]) {
   return sorted(captions)
      .map((c, i) => `${i + 1}\n${srtTime(c.startSec)} --> ${srtTime(c.endSec)}\n${c.text}\n`)
      .join('\n');
}

/** Parses SRT (as written by FFmpeg's whisper filter or by hand). Empty cues are dropped. */
export function parseSrt(srt: string): { startSec: number; endSec: number; text: string }[] {
   const t = (s: string) => {
      const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s);
      return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0').slice(0, 3)) / 1000 : NaN;
   };
   return srt
      .replace(/^\uFEFF/, '')
      .split(/\r?\n\s*\r?\n/)
      .map((block) => {
         const lines = block.split(/\r?\n/).filter((l) => l.trim() !== '');
         const i = lines.findIndex((l) => l.includes('-->'));
         if (i < 0) return null;
         const [a, b] = lines[i].split('-->');
         const text = lines.slice(i + 1).join('\n').trim();
         const startSec = t(a);
         const endSec = t(b);
         return text && Number.isFinite(startSec) && Number.isFinite(endSec) && endSec > startSec ? { startSec, endSec, text } : null;
      })
      .filter((c): c is { startSec: number; endSec: number; text: string } => c !== null);
}
