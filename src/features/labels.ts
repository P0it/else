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
] as const;
