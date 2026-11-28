import { useState } from 'react';
import { CheckCircle2, Copy, FileText, Sparkles } from 'lucide-react';
import { Button } from '@/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { EmptyState } from '@/patterns/EmptyState';
import { PendingAction } from '@/patterns/PendingAction';
import { copyText } from '@/lib/clipboard';
import { SCRIPTS } from '@/features/fixtures/scripts';
import type { Project } from '@/domain/types';

export function ScriptStage({ project }: { project: Project }) {
   const script = SCRIPTS[project.id];
   const approved = script?.versions.find((v) => v.approved) ?? script?.versions[0];
   const [versionId, setVersionId] = useState(approved?.id ?? '');
   if (!script) {
      return (
         <EmptyState
            icon={FileText}
            title="아직 스크립트가 없습니다"
            description="브리프를 바탕으로 직접 쓰거나, 공식 Claude 구독 연동 후 초안을 요청할 수 있습니다."
            action={<PendingAction label="초안 요청" milestone="M2" icon={Sparkles} size="sm" />}
         />
      );
   }
   const v = script.versions.find((x) => x.id === versionId) ?? script.versions[0];
   return (
      <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)_280px] gap-6 px-8 py-6">
         <section aria-label="스크립트 본문" className="flex min-w-0 flex-col gap-3">
            <div className="flex items-center gap-2">
               <h2 className="text-section">스크립트</h2>
               <Select value={v.id} onValueChange={setVersionId}>
                  <SelectTrigger aria-label="스크립트 버전" className="text-body h-7 w-auto gap-1.5">
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {script.versions.map((x) => (
                        <SelectItem key={x.id} value={x.id}>
                           {x.label} {x.approved ? '· 승인됨' : ''}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
               {v.approved && (
                  <span className="text-meta inline-flex items-center gap-1 text-success">
                     <CheckCircle2 className="size-3.5" aria-hidden />
                     승인된 버전
                  </span>
               )}
               <Button size="xs" variant="outline" className="ml-auto" onClick={() => copyText(v.text, `스크립트 ${v.label}`)}>
                  <Copy aria-hidden />
                  복사
               </Button>
            </div>
            <p className="text-meta text-text-muted">{v.note}. 새 버전을 만들어도 승인된 버전은 그대로 유지됩니다.</p>
            <pre className="text-body rounded-card border border-border-subtle bg-surface-raised p-4 font-sans whitespace-pre-wrap text-text-primary">{v.text}</pre>
         </section>
         <aside aria-label="훅 후보" className="flex flex-col gap-2">
            <h3 className="text-body-lg font-medium">훅 후보 A / B / C</h3>
            <ul className="flex flex-col gap-2">
               {script.hooks.map((h) => (
                  <li key={h.id} className="flex gap-2 rounded-card border border-border-subtle p-3">
                     <span className="text-mono text-text-muted">{h.id}</span>
                     <span className="text-body">{h.text}</span>
                  </li>
               ))}
            </ul>
            <PendingAction label="훅 변형 더 만들기" milestone="P1" icon={Sparkles} />
         </aside>
      </div>
   );
}
