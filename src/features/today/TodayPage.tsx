import { Link } from 'react-router';
import { ArrowRight, Clapperboard, Lightbulb, ListChecks, Receipt } from 'lucide-react';
import { Button } from '@/ui/button';
import { PageHeader } from '@/layouts/PageHeader';
import { DemoBadge } from '@/patterns/DemoBadge';
import { PendingAction } from '@/patterns/PendingAction';
import { MediaThumb } from '@/patterns/MediaThumb';
import { EmptyState } from '@/patterns/EmptyState';
import { MODE_LABELS, PROJECTS, STAGE_LABELS } from '@/features/fixtures';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { JobRow } from '@/patterns/JobRow';
import { ServerError } from '@/patterns/ServerError';

/** Today: one primary create action, resume, recent work, and only genuine job/cost state (none yet). */
export function TodayPage() {
   const recent = [...PROJECTS].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
   const current = recent[0];
   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader title="오늘" actions={<DemoBadge />} />
         <div className="min-h-0 flex-1 overflow-auto">
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-8 py-8">
               <section aria-labelledby="create-title" className="flex flex-col gap-4">
                  <h2 id="create-title" className="text-page">
                     오늘 무엇을 만들까요?
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                     <Button asChild size="sm">
                        <Link to="/radar">
                           <Lightbulb aria-hidden />
                           아이디어에서 시작
                        </Link>
                     </Button>
                     <PendingAction label="촬영본에서 시작" milestone="M2" icon={Clapperboard} size="sm" />
                  </div>
               </section>

               <section aria-labelledby="resume-title" className="flex flex-col gap-3">
                  <h2 id="resume-title" className="text-section">
                     이어서 하기
                  </h2>
                  <div className="grid grid-cols-[minmax(0,320px)_1fr] gap-5 rounded-card border border-border-subtle bg-surface-raised p-4">
                     <MediaThumb src={current.thumb} ratio={current.ratio} alt={current.title} />
                     <div className="flex min-w-0 flex-col gap-2">
                        <div className="text-meta flex items-center gap-2 text-text-muted">
                           <span>{MODE_LABELS[current.mode]}</span>·<span>{current.format}</span>
                           <DemoBadge className="ml-auto" />
                        </div>
                        <h3 className="text-section truncate" title={current.title}>
                           {current.title}
                        </h3>
                        <p className="text-body text-text-secondary">
                           현재 단계 <span className="text-text-primary">{STAGE_LABELS[current.stage]}</span> · 다음 할 일{' '}
                           <span className="text-text-primary">{current.nextStep}</span>
                        </p>
                        <div className="mt-auto">
                           <Button asChild size="sm" variant="secondary">
                              <Link to={`/projects/${current.id}/${current.stage}`}>
                                 이어서 작업
                                 <ArrowRight aria-hidden />
                              </Link>
                           </Button>
                        </div>
                     </div>
                  </div>
               </section>

               <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
                  <section aria-labelledby="recent-title" className="flex min-w-0 flex-col gap-3">
                     <div className="flex items-center justify-between">
                        <h2 id="recent-title" className="text-section">
                           최근 프로젝트
                        </h2>
                        <Link to="/projects" className="text-meta text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">
                           모두 보기
                        </Link>
                     </div>
                     <ul className="flex flex-col">
                        {recent.slice(1, 4).map((p) => (
                           <li key={p.id}>
                              <Link
                                 to={`/projects/${p.id}/${p.stage}`}
                                 className="grid grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-3 rounded-card px-2 py-2 outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50"
                              >
                                 <MediaThumb src={p.thumb} ratio={p.ratio} alt="" />
                                 <span className="flex min-w-0 flex-col">
                                    <span className="text-body truncate font-medium" title={p.title}>
                                       {p.title}
                                    </span>
                                    <span className="text-meta truncate text-text-muted">
                                       {STAGE_LABELS[p.stage]} · {p.nextStep}
                                    </span>
                                 </span>
                                 <span className="text-meta text-text-muted tabular-nums">{p.updatedAt}</span>
                              </Link>
                           </li>
                        ))}
                     </ul>
                  </section>

                  <div className="flex min-w-0 flex-col gap-4">
                     <RecentJobs />
                     <section aria-label="비용 · 시간" className="rounded-card border border-border-subtle">
                        <h2 className="text-body-lg border-b border-border-subtle px-4 py-2.5 font-medium">비용 · 시간</h2>
                        <div className="flex items-start gap-3 px-4 py-4">
                           <Receipt className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />
                           <div className="flex flex-col gap-1">
                              <p className="text-body font-medium">기록 없음</p>
                              <p className="text-meta text-text-muted">
                                 작업마다 실제 비용과 소요 시간을 기록하면 여기에 합계가 나타납니다. 추정치나 가짜 통계는 표시하지 않습니다.
                              </p>
                           </div>
                        </div>
                     </section>
                  </div>
               </div>
            </div>
         </div>
      </div>
   );
}

/** Real job state from the local API (no fixtures). */
function RecentJobs() {
   const jobs = useQuery({ queryKey: ['jobs', 'recent'], queryFn: () => api.jobs(3) });
   const list = jobs.data?.jobs ?? [];
   return (
      <section aria-label="작업" className="rounded-card border border-border-subtle">
         <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5">
            <h2 className="text-body-lg font-medium">작업</h2>
            <Link to="/jobs" className="text-meta text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">
               모두 보기
            </Link>
         </div>
         {jobs.isError ? (
            <div className="p-3">
               <ServerError error={jobs.error} onRetry={() => jobs.refetch()} />
            </div>
         ) : jobs.isPending ? null : list.length === 0 ? (
            <EmptyState
               icon={ListChecks}
               title="아직 실행된 작업이 없습니다"
               description="가져오기·썸네일·렌더 작업이 실제 상태로 이곳에 표시됩니다."
               className="py-8"
            />
         ) : (
            <ul className="flex flex-col py-1">
               {list.map((j) => (
                  <li key={j.id}>
                     <JobRow job={j} compact />
                  </li>
               ))}
            </ul>
         )}
      </section>
   );
}
