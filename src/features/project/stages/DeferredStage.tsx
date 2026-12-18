import { Film } from 'lucide-react';
import { EmptyState } from '@/patterns/EmptyState';

const COPY = {
   review: {
      icon: Film,
      title: '리뷰는 M3b에서 연결됩니다',
      description: '실제 렌더된 결과가 생기면 미리보기, A/B 비교, 타임코드 메모, 승인과 내보내기를 이곳에서 합니다.',
   },
} as const;

export function DeferredStage({ stage }: { stage: 'review' }) {
   const c = COPY[stage];
   return <EmptyState icon={c.icon} title={c.title} description={c.description} />;
}
