import type { Project } from './types';

export const PROJECTS: Project[] = [
   {
      id: 'rain-city',
      title: '비 오는 도시 4am 몽타주',
      mode: 'raw',
      stage: 'storyboard',
      format: '16:9 · 60초',
      language: '영어 자막',
      thumb: '/demo-media/rain-city.jpg',
      ratio: '16/9',
      updatedAt: '2026-11-27',
      nextStep: 'Shot 04 촬영 체크리스트 확인',
      brief: {
        audience: '도시 산책 영상을 즐기는 글로벌 시청자',
        format: '16:9 가로, 실사 B-roll 몽타주',
        length: '60초',
        language: '내레이션 없음, 영어 자막 3줄',
        mood: '고요함, 약간의 쓸쓸함, 따뜻한 마무리',
        budget: '촬영 자체 진행, 유료 생성 없음',
        boundaries: '사람 얼굴 클로즈업 금지, 상호명 노출 최소화',
      },
      demo: true,
   },
   {
      id: 'sky-blue',
      title: 'Why the sky is blue — 45s explainer',
      mode: 'idea',
      stage: 'production',
      format: '9:16 · 45초',
      language: 'English',
      thumb: '/demo-media/sky-blue.jpg',
      ratio: '16/9',
      updatedAt: '2026-11-26',
      nextStep: 'Shot 02 후보 3개 중 선택',
      brief: {
        audience: '과학 숏폼을 보는 10~20대',
        format: '9:16 세로, 생성형 이미지 + 모션',
        length: '45초',
        language: 'English narration',
        mood: '호기심, 경쾌함',
        budget: '외부 생성기 수동 handoff, 승인 없는 유료 실행 금지',
        boundaries: '과학적 사실 확인 필요, 출처 없는 수치 금지',
      },
      demo: true,
   },
   {
      id: 'dawn-market',
      title: '새벽 시장 사람들',
      mode: 'raw',
      stage: 'script',
      format: '16:9 · 3분',
      language: '한국어 + 영어 자막',
      thumb: '/demo-media/dawn-market.jpg',
      ratio: '16/9',
      updatedAt: '2026-11-24',
      nextStep: '스크립트 v2 검토',
      brief: {
        audience: '로컬 다큐 숏폼 시청자',
        format: '16:9, 인터뷰 A-roll + 시장 B-roll',
        length: '3분',
        language: '한국어 인터뷰, 영어 자막',
        mood: '활기, 존중',
        budget: '촬영 자체 진행',
        boundaries: '촬영 동의 받은 인물만 등장',
      },
      demo: true,
   },
   {
      id: 'night-train',
      title: 'Night train to nowhere — 실험',
      mode: 'idea',
      stage: 'brief',
      format: '1:1 · 30초',
      language: 'Music only',
      thumb: '/demo-media/night-train.jpg',
      ratio: '16/9',
      updatedAt: '2026-11-21',
      nextStep: '브리프 무드 정의',
      brief: {
        audience: '실험 영상 / 뮤직 비주얼 관심층',
        format: '1:1, 생성형 루프',
        length: '30초',
        language: '음악만',
        mood: '몽환, 반복',
        budget: '미정',
        boundaries: '저작권 있는 음악 사용 금지',
      },
      demo: true,
   },
];

export const STAGE_LABELS: Record<Project['stage'], string> = {
   brief: '브리프',
   script: '스크립트',
   storyboard: '스토리보드',
   production: '제작',
   edit: '편집',
   review: '리뷰',
};

export const MODE_LABELS: Record<Project['mode'], string> = {
   idea: '아이디어 → 영상',
   raw: '촬영본 → 편집',
};

export function getProject(id: string | undefined) {
   return PROJECTS.find((p) => p.id === id);
}
