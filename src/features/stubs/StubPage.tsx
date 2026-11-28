import { Construction } from 'lucide-react';
import { PageHeader } from '@/layouts/PageHeader';
import { EmptyState } from '@/patterns/EmptyState';
import { DemoBadge } from '@/patterns/DemoBadge';

/** M1a route stub. Replaced by real fixture screens in M1b. */
export function StubPage({ title }: { title: string }) {
   return (
      <>
         <PageHeader title={title} actions={<DemoBadge />} />
         <EmptyState
            icon={Construction}
            title={`${title} 화면은 M1b에서 구현됩니다`}
            description="디자인 시스템(M1a) 승인 후 고정 데이터 기반 프로토타입을 완성합니다."
         />
      </>
   );
}
