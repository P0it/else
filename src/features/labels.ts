/** Korean UI labels for domain enums (shared by real screens and demo fixtures). */
export const LANE_LABELS = { trend: '트렌드 영감', original: '오리지널', experimental: '실험' } as const;
export const MEDIUM_LABELS = { short: '숏폼', long: '롱폼', vertical: '세로' } as const;
export const IDEA_STATUS_LABELS = { new: '새 아이디어', saved: '저장됨', rejected: '보류' } as const;
export const STAGE_LABELS = { brief: '브리프', script: '스크립트', storyboard: '스토리보드', production: '제작', edit: '편집', review: '리뷰' } as const;
export const MODE_LABELS = { idea: '아이디어 → 영상', raw: '촬영본 → 편집' } as const;
export const BRIEF_FIELDS = [
   ['audience', '대상 시청자'],
   ['format', '형식'],
   ['length', '길이'],
   ['language', '언어'],
   ['mood', '무드'],
   ['budget', '예산'],
   ['boundaries', '창작 경계'],
   ['reference', '레퍼런스'],
] as const;

export const PRESET_LABELS = { '16:9-1080': '16:9 · 1080p', '16:9-720': '16:9 · 720p', '9:16-1080': '9:16 · 1080p', '9:16-720': '9:16 · 720p' } as const;
export const FIT_LABELS = { contain: '맞추기 (여백)', cover: '채우기 (가운데 자르기)' } as const;
/** Human review before approval (PRD FR-06). Every item is confirmed by the owner; none is checked automatically. */
export const REVIEW_CHECKLIST = [
   { key: 'quality', label: '화질·소리', hint: '끝까지 재생해 보고 깨짐, 끊김, 소리 문제가 없다' },
   { key: 'identity', label: '인물 일관성', hint: '등장 인물의 얼굴과 모습이 장면마다 맞다 (인물이 없으면 확인으로 둔다)' },
   { key: 'rights', label: '권리', hint: '쓰인 영상, 이미지, 음악을 쓸 권리가 있다' },
   { key: 'facts', label: '사실·의미', hint: '내용이 사실과 다르거나 오해를 부르지 않는다' },
   { key: 'disclosure', label: '고지', hint: 'AI 생성, 광고 등 필요한 표시를 넣었거나 필요 없다' },
] as const;
