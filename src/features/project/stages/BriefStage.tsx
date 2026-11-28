import { Copy, FileJson } from 'lucide-react';
import { Button } from '@/ui/button';
import { PendingAction } from '@/patterns/PendingAction';
import { MetaList } from '@/patterns/MetaList';
import { copyText } from '@/lib/clipboard';
import type { Project } from '@/domain/types';

function briefMarkdown(p: Project) {
   const b = p.brief;
   return `# ${p.title}\n\n- Audience: ${b.audience}\n- Format: ${b.format}\n- Length: ${b.length}\n- Language: ${b.language}\n- Mood: ${b.mood}\n- Budget: ${b.budget}\n- Creative boundaries: ${b.boundaries}\n`;
}

export function BriefStage({ project }: { project: Project }) {
   const b = project.brief;
   return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-8 py-6">
         <div className="flex items-center justify-between">
            <h2 className="text-section">브리프</h2>
            <div className="flex gap-2">
               <Button size="xs" variant="outline" onClick={() => copyText(briefMarkdown(project), '브리프 Markdown')}>
                  <Copy aria-hidden />
                  Markdown 복사
               </Button>
               <PendingAction label="JSON 내보내기" milestone="M2" icon={FileJson} />
            </div>
         </div>
         <div className="rounded-card border border-border-subtle bg-surface-raised px-4">
            <MetaList
               items={[
                  ['대상 시청자', b.audience],
                  ['형식', b.format],
                  ['길이', b.length],
                  ['언어', b.language],
                  ['무드', b.mood],
                  ['예산', b.budget],
                  ['창작 경계', b.boundaries],
               ]}
            />
         </div>
      </div>
   );
}
