/** Gallery fixtures — all strings are demo content, not real data. */
export const KO_LONG = '크리에이티브 레이더 아카이브에서 가져온 아주 긴 제목의 영상 프로젝트';
export const EN_LONG = 'A very long English title for a video project pulled from the Creative Radar archive';

export const KO_PARAGRAPH =
   '무엇을 만들지 발견하고, 실제로 공개할 만한 콘텐츠를 적은 반복 작업으로 완성한다. 트렌드는 영감과 수요의 증거일 뿐 제작 지시가 아니다.';
export const EN_PARAGRAPH =
   'Discover what to make, then finish work worth publishing with fewer repetitive steps. Trends are evidence of interest, not instructions.';
export const MIXED_LINE = '스토리보드 Shot 03 · 16:9 · 00:04.20 · Kling v3 handoff';

export const GALLERY_SECTIONS = [
   { id: 'brand', label: '브랜드' },
   { id: 'font', label: '폰트 비교' },
   { id: 'color', label: '컬러 토큰' },
   { id: 'type', label: '타이포그래피' },
   { id: 'primitives', label: '프리미티브' },
   { id: 'layout', label: '레이아웃' },
   { id: 'patterns', label: '패턴' },
] as const;

export type GallerySectionId = (typeof GALLERY_SECTIONS)[number]['id'];

export const DEMO_TABLE_ROWS = [
   { title: '비 오는 도시 4am 몽타주', mode: '실사 편집', status: 'planned' as const, updated: '데모' },
   { title: 'Why the sky is blue — 45s', mode: '생성형', status: 'waiting' as const, updated: '데모' },
   { title: KO_LONG, mode: '실사 편집', status: 'failed' as const, updated: '데모' },
];
