export type ScriptVersion = { id: string; label: string; approved: boolean; text: string; note: string };
export type HookCandidate = { id: 'A' | 'B' | 'C'; text: string };

export const SCRIPTS: Record<string, { versions: ScriptVersion[]; hooks: HookCandidate[] }> = {
   'rain-city': {
      versions: [
         { id: 'v1', label: 'v1', approved: false, note: '첫 초안', text: '[00:00] 신호등이 바뀐다. 아무도 건너지 않는다.\n[00:06] 편의점 불빛만 깨어 있다.\n[00:11] 빈 정류장, 빗소리.\n[00:18] 물웅덩이 속 도시.\n[00:24] 첫 지하철.\n[00:32] 하늘이 밝아온다.' },
         { id: 'v2', label: 'v2', approved: true, note: '자막 3줄로 축약 · 승인', text: 'SUBTITLE 1 (00:02) — "4:00 AM. The city forgets to wake up."\nSUBTITLE 2 (00:20) — "Only the rain keeps working."\nSUBTITLE 3 (00:34) — "Then, the first train."\n\n화면: 대사 없음. 소리 중심. 마지막 6초 블루 아워.' },
         { id: 'v3', label: 'v3', approved: false, note: '작업 중 — 승인 전', text: 'SUBTITLE 1 (00:02) — "4:00 AM."\nSUBTITLE 2 (00:20) — "Rain, on shift."\nSUBTITLE 3 (00:34) — "First train. First light."' },
      ],
      hooks: [
         { id: 'A', text: '"4:00 AM. The city forgets to wake up."' },
         { id: 'B', text: '소리 없이 신호등 반사만 3초' },
         { id: 'C', text: '"Have you ever heard a city sleep?"' },
      ],
   },
   'sky-blue': {
      versions: [
         { id: 'v1', label: 'v1', approved: true, note: '승인 · 사실 확인 필요 표시 포함', text: 'HOOK (0–3s): "Why is the sky blue — and not violet?"\nBODY (3–35s): Sunlight is all colors. Air molecules scatter short wavelengths more (Rayleigh scattering). [사실 확인 필요: 출처 링크]\nPAYOFF (35–45s): "Next: why sunsets are red."' },
      ],
      hooks: [
         { id: 'A', text: '"Why is the sky blue — and not violet?"' },
         { id: 'B', text: '"The sky is lying to you."' },
         { id: 'C', text: '"Light plays tug-of-war with air."' },
      ],
   },
};
