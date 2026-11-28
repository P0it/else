import type { Asset } from './types';

const base = { rights: '직접 생성 (FFmpeg 데모 그라디언트)', linkedProjects: [] as string[], demo: true as const };

export const ASSETS: Asset[] = [
   { ...base, id: 'a01', name: 'clip-rain-city.mp4', kind: 'video', status: 'ok', thumb: '/demo-media/clip-rain-city.jpg', src: '/demo-media/clip-rain-city.mp4', ratio: '16/9', width: 640, height: 360, durationSec: 4, codec: 'H.264', sizeBytes: 12019, hash: '7c1e9a40', tags: ['도시', 'B-roll'], linkedProjects: ['rain-city'], importedAt: '2026-11-27' },
   { ...base, id: 'a02', name: 'clip-neon-alley.mp4', kind: 'video', status: 'ok', thumb: '/demo-media/clip-neon-alley.jpg', src: '/demo-media/clip-neon-alley.mp4', ratio: '16/9', width: 640, height: 360, durationSec: 4, codec: 'H.264', sizeBytes: 36854, hash: 'b2f04d11', tags: ['네온', '실험'], importedAt: '2026-11-27' },
   { ...base, id: 'a03', name: 'rain-city.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/rain-city.jpg', ratio: '16/9', width: 640, height: 360, codec: 'JPEG', sizeBytes: 10403, hash: '19aa03ce', tags: ['도시', '썸네일'], duplicateCount: 2, linkedProjects: ['rain-city'], importedAt: '2026-11-26' },
   { ...base, id: 'a04', name: 'sky-blue.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/sky-blue.jpg', ratio: '16/9', width: 640, height: 360, codec: 'JPEG', sizeBytes: 9829, hash: '5e7710b2', tags: ['과학', '하늘'], linkedProjects: ['sky-blue'], importedAt: '2026-11-26' },
   { ...base, id: 'a05', name: 'vertical-tide.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/vertical-tide.jpg', ratio: '9/16', width: 360, height: 640, codec: 'JPEG', sizeBytes: 8715, hash: 'c03b8e2a', tags: ['세로', '생성형 후보'], parentId: 'a04', linkedProjects: ['sky-blue'], importedAt: '2026-11-25' },
   { ...base, id: 'a06', name: 'vertical-bloom.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/vertical-bloom.jpg', ratio: '9/16', width: 360, height: 640, codec: 'JPEG', sizeBytes: 9358, hash: 'e81f22d9', tags: ['세로', '생성형 후보'], importedAt: '2026-11-25' },
   { ...base, id: 'a07', name: 'square-ember.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/square-ember.jpg', ratio: '1/1', width: 480, height: 480, codec: 'JPEG', sizeBytes: 10186, hash: '4aa9c7f0', tags: ['정사각'], importedAt: '2026-11-24' },
   { ...base, id: 'a08', name: 'dawn-market.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/dawn-market.jpg', ratio: '16/9', width: 640, height: 360, codec: 'JPEG', sizeBytes: 11458, hash: 'f6d2318b', tags: ['시장', '다큐'], linkedProjects: ['dawn-market'], importedAt: '2026-11-24' },
   { ...base, id: 'a09', name: 'interview-market-01.mov', kind: 'video', status: 'missing', ratio: '16/9', width: 1920, height: 1080, durationSec: 214, codec: 'ProRes 422', sizeBytes: 3_221_225_472, hash: '0be4a6d3', tags: ['인터뷰', 'A-roll'], rights: '직접 촬영 (데모 메타데이터, 파일 없음)', linkedProjects: ['dawn-market'], importedAt: '2026-11-20' },
   { ...base, id: 'a10', name: 'forest-ambience.wav', kind: 'audio', status: 'ok', ratio: '16/9', durationSec: 92, codec: 'PCM 48kHz', sizeBytes: 17_664_000, hash: '2d9f5e71', tags: ['앰비언트', '숲'], rights: '직접 녹음 (데모 메타데이터)', importedAt: '2026-11-19' },
   { ...base, id: 'a11', name: 'forest-fog.jpg', kind: 'image', status: 'processing', thumb: '/demo-media/forest-fog.jpg', ratio: '16/9', width: 640, height: 360, codec: 'JPEG', sizeBytes: 10361, hash: '8c3b0a54', tags: ['숲', '루프'], importedAt: '2026-11-28' },
   { ...base, id: 'a12', name: 'desert-noon.jpg', kind: 'image', status: 'ok', thumb: '/demo-media/desert-noon.jpg', ratio: '16/9', width: 640, height: 360, codec: 'JPEG', sizeBytes: 12176, hash: 'a7e6119c', tags: ['사막', '보류'], importedAt: '2026-11-18' },
];

export const ASSET_KIND_LABELS: Record<Asset['kind'], string> = { image: '이미지', video: '영상', audio: '오디오' };
export const ASSET_STATUS_LABELS: Record<Asset['status'], string> = { ok: '정상', missing: '파일 없음', processing: '처리 대기' };

export function formatBytes(n: number) {
   if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`;
   if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
   return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function formatDuration(sec?: number) {
   if (sec === undefined) return undefined;
   const m = Math.floor(sec / 60);
   const s = Math.round(sec % 60);
   return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
