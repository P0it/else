import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, FileOutput, FolderSearch } from 'lucide-react';
import { Button } from '@/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { PageHeader } from '@/layouts/PageHeader';
import { PROJECT_STAGE_TABS, WorkspaceTabList, WorkspaceTabPanel, WorkspaceTabs } from '@/layouts/WorkspaceTabs';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError, type ProjectStage } from '@/lib/api';
import { STAGE_LABELS } from '@/features/labels';
import { BriefStage } from '@/features/project/stages/BriefStage';
import { ScriptStage } from '@/features/project/stages/ScriptStage';
import { StoryboardStage } from '@/features/project/stages/StoryboardStage';
import { ProductionStage } from '@/features/project/stages/ProductionStage';
import { EditStage } from '@/features/project/stages/EditStage';
import { ReviewStage } from '@/features/project/stages/ReviewStage';

const STAGES = PROJECT_STAGE_TABS.map((t) => t.value) as ProjectStage[];

/** Artifact-first project workspace: the stage artifact is the center; no chat column. */
export function ProjectWorkspace() {
   const { projectId = '', stage: stageParam } = useParams();
   const navigate = useNavigate();
   const qc = useQueryClient();
   const q = useQuery({ queryKey: ['project', projectId], queryFn: () => api.project(projectId), retry: false });
   const setStage = useMutation({
      mutationFn: (stage: ProjectStage) => api.updateProject(projectId, { stage }),
      onSuccess: (p) => {
         qc.setQueryData(['project', projectId], p);
         qc.invalidateQueries({ queryKey: ['projects'] });
      },
   });

   if (q.isError) {
      const notFound = q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 400);
      return (
         <div className="flex h-full flex-col">
            <PageHeader title="프로젝트" />
            {notFound ? (
               <EmptyState
                  icon={FolderSearch}
                  title="프로젝트를 찾을 수 없습니다"
                  description="삭제되었거나 주소가 잘못되었습니다."
                  action={
                     <Button asChild size="sm" variant="secondary">
                        <Link to="/projects">프로젝트 목록</Link>
                     </Button>
                  }
               />
            ) : (
               <div className="p-6">
                  <ServerError error={q.error} onRetry={() => q.refetch()} />
               </div>
            )}
         </div>
      );
   }
   const project = q.data;
   if (!project) return null;
   const stage: ProjectStage = STAGES.includes(stageParam as ProjectStage) ? (stageParam as ProjectStage) : project.stage;

   return (
      <WorkspaceTabs value={stage} onValueChange={(v) => navigate(`/projects/${project.id}/${v}`)} className="flex h-full min-h-0 flex-col">
         <PageHeader
            title={project.title}
            leading={
               <nav aria-label="경로" className="text-body-lg flex items-center gap-1 text-text-secondary">
                  <Link to="/projects" className="rounded-control underline-offset-4 outline-none hover:text-text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                     프로젝트
                  </Link>
                  <ChevronRight className="size-3.5 text-text-muted" aria-hidden />
               </nav>
            }
            actions={
               <>
                  <Select value={project.stage} onValueChange={(v) => setStage.mutate(v as ProjectStage)}>
                     <SelectTrigger aria-label="진행 단계" className="text-body h-7 w-auto gap-1.5">
                        <span className="text-text-muted">진행</span>
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {STAGES.map((s) => (
                           <SelectItem key={s} value={s}>
                              {STAGE_LABELS[s]}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
                  <Button asChild size="xs" variant="outline">
                     <Link to={`/projects/${project.id}/review`}>
                        <FileOutput aria-hidden />
                        내보내기
                     </Link>
                  </Button>
               </>
            }
            options={<WorkspaceTabList tabs={PROJECT_STAGE_TABS} label="작업 단계" />}
         />
         <div className="min-h-0 flex-1 overflow-hidden">
            <WorkspaceTabPanel value="brief" className="h-full overflow-auto">
               <BriefStage project={project} />
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="script" className="h-full overflow-auto">
               <ScriptStage project={project} />
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="storyboard" className="h-full">
               <StoryboardStage project={project} />
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="production" className="h-full overflow-auto">
               <ProductionStage project={project} />
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="edit" className="h-full overflow-auto">
               <EditStage project={project} />
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="review" className="h-full overflow-auto">
               <ReviewStage project={project} />
            </WorkspaceTabPanel>
         </div>
      </WorkspaceTabs>
   );
}
