import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, DatabaseBackup, FolderPlus, HardDrive, RefreshCw, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import {
   AlertDialog,
   AlertDialogAction,
   AlertDialogCancel,
   AlertDialogContent,
   AlertDialogDescription,
   AlertDialogFooter,
   AlertDialogHeader,
   AlertDialogTitle,
} from '@/ui/alert-dialog';
import { Skeleton } from '@/ui/skeleton';
import { PageHeader } from '@/layouts/PageHeader';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError, type ToolStatus } from '@/lib/api';
import { cn } from '@/lib/cn';

const ROOT_ERRORS: Record<string, string> = {
   NOT_FOUND: '폴더가 존재하지 않습니다.',
   NOT_A_DIRECTORY: '파일이 아니라 폴더 경로를 입력하세요.',
   DUPLICATE: '이미 허용된 폴더입니다.',
   NOT_ALLOWED: 'C:\\Users\\... 처럼 전체 경로를 입력하세요.',
};

function Section({ title, icon: Icon, children, description }: { title: string; icon: typeof HardDrive; children: React.ReactNode; description?: string }) {
   return (
      <section aria-labelledby={`s-${title}`} className="flex flex-col gap-3 rounded-card border border-border-subtle p-5">
         <div className="flex items-start gap-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />
            <div className="flex flex-col gap-0.5">
               <h2 id={`s-${title}`} className="text-section">
                  {title}
               </h2>
               {description && <p className="text-body text-text-secondary">{description}</p>}
            </div>
         </div>
         {children}
      </section>
   );
}

function ToolLine({ name, tool }: { name: string; tool?: ToolStatus }) {
   const ok = tool?.status === 'ok';
   return (
      <div className="grid grid-cols-[120px_minmax(0,1fr)] items-baseline gap-3 py-1.5">
         <span className="text-body text-text-secondary">{name}</span>
         {!tool ? (
            <Skeleton className="h-4 w-40" />
         ) : (
            <span className="flex min-w-0 items-center gap-1.5">
               {ok ? <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden /> : <XCircle className="size-3.5 shrink-0 text-danger" aria-hidden />}
               <span className="text-body">{ok ? `설치됨 · ${tool.version ?? '버전 확인 불가'}` : tool.status === 'missing' ? '없음' : '오류'}</span>
               {tool.path && <span className="text-mono truncate text-text-muted" title={tool.path}>{tool.path}</span>}
               {!ok && tool.hint && <span className="text-meta text-text-muted">{tool.hint}</span>}
            </span>
         )}
      </div>
   );
}

function BackupSection() {
   const qc = useQueryClient();
   const list = useQuery({ queryKey: ['backups'], queryFn: api.backups });
   const run = useMutation({ mutationFn: api.backup, onSuccess: () => qc.invalidateQueries({ queryKey: ['backups'] }) });
   const items = list.data?.backups ?? [];
   return (
      <Section title="백업" icon={DatabaseBackup} description="데이터베이스를 작업 폴더의 backups에 복사합니다. 마이그레이션 직전에도 자동으로 백업합니다.">
         <div className="flex items-center gap-2">
            <Button size="xs" variant="secondary" onClick={() => run.mutate()} disabled={run.isPending || list.isError}>
               <DatabaseBackup aria-hidden />
               지금 백업
            </Button>
            {run.isSuccess && <span className="text-meta text-success">백업했습니다 · {formatBytes(run.data.sizeBytes)}</span>}
            {run.isError && <span className="text-meta text-danger">백업하지 못했습니다</span>}
         </div>
         {list.isError ? (
            <ServerError error={list.error} onRetry={() => list.refetch()} />
         ) : items.length === 0 ? (
            <p className="text-body text-text-muted">아직 백업이 없습니다.</p>
         ) : (
            <ul aria-label="백업 목록" className="flex flex-col divide-y divide-border-subtle rounded-control border border-border-subtle">
               {items.slice(0, 5).map((b) => (
                  <li key={b.name} className="flex items-center gap-3 px-3 py-2">
                     <span className="text-mono min-w-0 flex-1 truncate" title={b.name}>
                        {b.name}
                     </span>
                     <span className="text-meta text-text-muted tabular-nums">{formatBytes(b.sizeBytes)}</span>
                  </li>
               ))}
            </ul>
         )}
         <p className="text-meta text-text-muted">
            복원은 앱을 끈 상태에서 터미널로 실행합니다: <code className="text-mono">pnpm restore &lt;백업 파일&gt;</code>. 복원 전에 현재 DB를 먼저 보관합니다.
         </p>
      </Section>
   );
}

export function SettingsPage() {
   const qc = useQueryClient();
   const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings });
   const tools = useQuery({ queryKey: ['tools'], queryFn: () => api.tools() });
   const [draft, setDraft] = useState('');
   const [removing, setRemoving] = useState<string | null>(null);

   const add = useMutation({
      mutationFn: (p: string) => api.addRoot(p),
      onSuccess: () => {
         setDraft('');
         qc.invalidateQueries({ queryKey: ['settings'] });
      },
   });
   const remove = useMutation({
      mutationFn: (p: string) => api.removeRoot(p),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
   });
   const refreshTools = useMutation({
      mutationFn: () => api.tools(true),
      onSuccess: (data) => qc.setQueryData(['tools'], data),
   });

   const addError = add.error instanceof ApiError ? (ROOT_ERRORS[add.error.code] ?? add.error.message) : add.error ? String(add.error) : null;
   const claude = tools.data?.claude;

   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader title="설정" />
         <div className="min-h-0 flex-1 overflow-auto">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-8 py-6">
               {settings.isError ? (
                  <ServerError error={settings.error} onRetry={() => settings.refetch()} />
               ) : (
                  <>
                     {settings.data?.warnings.map((w) => (
                        <div key={w} role="alert" className="text-body flex items-center gap-2 rounded-card border border-border-subtle bg-surface-raised p-3">
                           <AlertTriangle className="size-4 text-warning" aria-hidden />
                           {w}
                        </div>
                     ))}

                     <Section title="작업 폴더" icon={HardDrive} description="데이터베이스, 썸네일, 내보내기, 백업이 저장됩니다. 원본 파일은 여기로 복사하지 않습니다.">
                        {settings.data ? (
                           <code className="text-mono rounded-control bg-surface-raised px-2 py-1.5 text-text-primary">{settings.data.workspace}</code>
                        ) : (
                           <Skeleton className="h-7 w-72" />
                        )}
                     </Section>

                     <Section title="허용 폴더" icon={FolderPlus} description="else.는 이 폴더 안의 파일만 읽습니다. 목록에서 빼도 파일은 삭제되지 않습니다.">
                        <ul aria-label="허용 폴더 목록" className="flex flex-col divide-y divide-border-subtle rounded-control border border-border-subtle">
                           {settings.data?.approvedRoots.length === 0 && <li className="text-body px-3 py-3 text-text-muted">허용된 폴더가 없습니다.</li>}
                           {settings.data?.approvedRoots.map((r) => (
                              <li key={r.path} className="flex items-center gap-2 px-3 py-2">
                                 <span className={cn('text-mono min-w-0 flex-1 truncate', !r.exists && 'text-text-muted line-through')} title={r.path}>
                                    {r.path}
                                 </span>
                                 {!r.exists && <span className="text-meta text-warning">폴더 없음</span>}
                                 <Button variant="ghost" size="icon" className="size-7" aria-label={`${r.path} 허용 해제`} onClick={() => setRemoving(r.path)}>
                                    <Trash2 aria-hidden />
                                 </Button>
                              </li>
                           ))}
                        </ul>
                        <form
                           className="flex flex-col gap-1.5"
                           onSubmit={(e) => {
                              e.preventDefault();
                              if (draft.trim()) add.mutate(draft.trim());
                           }}
                        >
                           <Label htmlFor="root-input">폴더 추가</Label>
                           <div className="flex gap-2">
                              <Input
                                 id="root-input"
                                 value={draft}
                                 onChange={(e) => {
                                    setDraft(e.target.value);
                                    if (add.isError) add.reset();
                                 }}
                                 placeholder="예: D:\영상\촬영본"
                                 aria-invalid={addError ? true : undefined}
                                 aria-describedby={addError ? 'root-error' : undefined}
                                 className="text-mono h-8"
                              />
                              <Button type="submit" size="sm" variant="secondary" disabled={!draft.trim() || add.isPending}>
                                 추가
                              </Button>
                           </div>
                           {addError && (
                              <p id="root-error" role="alert" className="text-meta text-danger">
                                 {addError}
                              </p>
                           )}
                        </form>
                     </Section>
                  </>
               )}

               <Section title="도구 상태" icon={RefreshCw} description="로컬에 설치된 도구만 사용합니다. 유료 API로 자동 전환하지 않습니다.">
                  {tools.isError ? (
                     <ServerError error={tools.error} onRetry={() => tools.refetch()} />
                  ) : (
                     <div className="flex flex-col">
                        <ToolLine name="FFmpeg" tool={tools.data?.ffmpeg} />
                        <ToolLine name="ffprobe" tool={tools.data?.ffprobe} />
                        <div className="grid grid-cols-[120px_minmax(0,1fr)] items-baseline gap-3 py-1.5">
                           <span className="text-body text-text-secondary">Claude CLI</span>
                           {!claude ? (
                              <Skeleton className="h-4 w-40" />
                           ) : (
                              <span className="text-body flex items-center gap-1.5">
                                 {claude.status === 'logged_in' ? (
                                    <CheckCircle2 className="size-3.5 text-success" aria-hidden />
                                 ) : (
                                    <XCircle className="size-3.5 text-text-muted" aria-hidden />
                                 )}
                                 {claude.status === 'logged_in'
                                    ? `공식 구독 인증됨${claude.plan ? ` · ${claude.plan}` : ''}`
                                    : claude.status === 'logged_out'
                                      ? '로그인 필요 — 터미널에서 claude 실행 후 /login'
                                      : claude.status === 'missing'
                                        ? '설치되지 않음'
                                        : '상태 확인 실패'}
                              </span>
                           )}
                        </div>
                        <div className="pt-2">
                           <Button size="xs" variant="outline" onClick={() => refreshTools.mutate()} disabled={refreshTools.isPending}>
                              <RefreshCw aria-hidden className={cn(refreshTools.isPending && 'motion-safe:animate-spin')} />
                              다시 확인
                           </Button>
                        </div>
                     </div>
                  )}
               </Section>

               <BackupSection />

               <Section title="개인정보 · 비용 정책" icon={ShieldCheck}>
                  <ul className="text-body flex list-disc flex-col gap-1 pl-5 text-text-secondary">
                     <li>앱은 127.0.0.1에서만 열리고 외부 접속을 받지 않습니다.</li>
                     <li>원본 영상·얼굴·음성 파일을 외부로 보내지 않습니다. 외부 전송이 필요한 기능은 대상·파일·목적을 확인받습니다.</li>
                     <li>유료 실행이나 비용 발생은 명시적 승인 없이 하지 않습니다. 비용은 실제 기록만 표시합니다.</li>
                     <li>원본 파일은 이동·수정·삭제하지 않습니다. SNS 발행은 하지 않습니다.</li>
                  </ul>
               </Section>
            </div>
         </div>

         <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>허용 폴더에서 뺄까요?</AlertDialogTitle>
                  <AlertDialogDescription>
                     {removing} — else.가 이 폴더를 더 이상 읽지 않습니다. 폴더와 파일은 그대로 남습니다.
                  </AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction
                     onClick={() => {
                        if (removing) remove.mutate(removing);
                        setRemoving(null);
                     }}
                  >
                     허용 해제
                  </AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </div>
   );
}
