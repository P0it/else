import { Film, Scissors } from 'lucide-react';
import { EmptyState } from '@/patterns/EmptyState';

const COPY = {
   edit: {
      icon: Scissors,
      title: '편집은 M3에서 연결됩니다',
      description:
         '검증된 외부 편집기 또는 FFmpeg 대체 경로(트림 · 연결 · 오디오 레벨 · 자막)로 처리하고, 원본은 바꾸지 않습니다. 실제로 동작하지 않는 타임라인은 보여주지 않습니다.',
   },
   review: {
      icon: Film,
      title: '리뷰는 M3에서 연결됩니다',
      description: '실제 렌더된 결과가 생기면 미리보기, A/B 비교, 타임코드 메모, 승인과 내보내기를 이곳에서 합니다.',
   },
} as const;

export function DeferredStage({ stage }: { stage: 'edit' | 'review' }) {
   const c = COPY[stage];
   return <EmptyState icon={c.icon} title={c.title} description={c.description} />;
}
