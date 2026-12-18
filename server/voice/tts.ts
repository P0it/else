import { writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { runProcess } from '../jobs/process';

/**
 * Local speech synthesis with the voices the operating system already has. Nothing is sent anywhere and nothing is
 * charged. Windows: System.Speech (SAPI) through PowerShell. macOS: `say`. Other systems: unavailable.
 * The text is passed through a UTF-8 file and paths through environment variables, never interpolated into a command.
 */
export type TtsEngine = { id: 'windows-sapi' | 'macos-say'; label: string };
export type TtsVoice = { id: string; language: string };

export function ttsEngine(platform: NodeJS.Platform = process.platform): TtsEngine | null {
   if (platform === 'win32') return { id: 'windows-sapi', label: 'Windows 음성' };
   if (platform === 'darwin') return { id: 'macos-say', label: 'macOS 음성' };
   return null;
}

const PS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command'];
const PS_LIST =
   "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Speech; " +
   '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ' +
   '@($s.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { [pscustomobject]@{ id = $_.VoiceInfo.Name; language = $_.VoiceInfo.Culture.Name } }) | ConvertTo-Json -Compress; $s.Dispose()';
const PS_SPEAK =
   "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; " +
   '$s.SelectVoice($env:ELSE_TTS_VOICE); $s.Rate = [int]$env:ELSE_TTS_RATE; $s.SetOutputToWaveFile($env:ELSE_TTS_OUT); ' +
   '$s.Speak([IO.File]::ReadAllText($env:ELSE_TTS_TEXT, [Text.Encoding]::UTF8)); $s.Dispose()';

/** Parses `say -v '?'` lines such as "Yuna                ko_KR    # 안녕하세요." */
export function parseSayVoices(out: string): TtsVoice[] {
   return out
      .split(/\r?\n/)
      .map((l) => /^(.+?)\s+([a-z]{2,3}_[A-Z]{2}[A-Za-z0-9_]*)\s+#/.exec(l))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => ({ id: m[1].trim(), language: m[2].replace('_', '-') }));
}

export async function listVoices(engine: TtsEngine, signal: AbortSignal): Promise<TtsVoice[]> {
   if (engine.id === 'windows-sapi') {
      const r = await runProcess('powershell.exe', [...PS, PS_LIST], { signal, timeoutMs: 30_000 });
      const parsed = JSON.parse(r.stdout.trim() || '[]') as TtsVoice | TtsVoice[];
      return (Array.isArray(parsed) ? parsed : [parsed]).filter((v) => v?.id);
   }
   const r = await runProcess('say', ['-v', '?'], { signal, timeoutMs: 30_000 });
   return parseSayVoices(r.stdout);
}

/** rate: -5 (slow) … 0 … +5 (fast). */
export async function synthesize(opts: { engine: TtsEngine; text: string; voiceId: string; rate: number; out: string; tempDir: string; ffmpeg: string; signal: AbortSignal; env: NodeJS.ProcessEnv }) {
   const id = randomUUID();
   const textFile = path.join(opts.tempDir, `${id}.txt`);
   const raw = path.join(opts.tempDir, `${id}.${opts.engine.id === 'windows-sapi' ? 'wav' : 'aiff'}`);
   writeFileSync(textFile, opts.text, 'utf8');
   try {
      if (opts.engine.id === 'windows-sapi') {
         await runProcess('powershell.exe', [...PS, PS_SPEAK], {
            signal: opts.signal,
            timeoutMs: 10 * 60_000,
            env: { ...opts.env, ELSE_TTS_VOICE: opts.voiceId, ELSE_TTS_RATE: String(opts.rate * 2), ELSE_TTS_OUT: raw, ELSE_TTS_TEXT: textFile },
         });
      } else {
         await runProcess('say', ['-v', opts.voiceId, '-r', String(Math.round(175 + opts.rate * 20)), '-f', textFile, '-o', raw], { signal: opts.signal, timeoutMs: 10 * 60_000 });
      }
      // 48 kHz mono PCM: the render mixes at 48 kHz; written fresh (never over an existing file).
      await runProcess(opts.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-i', raw, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', opts.out], { signal: opts.signal, timeoutMs: 5 * 60_000 });
   } finally {
      rmSync(textFile, { force: true });
      rmSync(raw, { force: true });
   }
}
