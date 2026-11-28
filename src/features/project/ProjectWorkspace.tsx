import { Link, useNavigate, useParams } from 'react-router';
import { ChevronRight, FileOutput, FolderSearch } from 'lucide-react';
import { Button } from '@/ui/button';
import { PageHeader } from '@/layouts/PageHeader';
import { PROJECT_STAGE_TABS, WorkspaceTabList, WorkspaceTabPanel, WorkspaceTabs } from '@/layouts/WorkspaceTabs';
import { DemoBadge } from '@/patterns/DemoBadge';
import { EmptyState } from '@/patterns/EmptyState';
import { PendingAction } from '@/patterns/PendingAction';
import { getProject } from '@/features/fixtures';
import { BriefStage } from '@/features/project/stages/BriefStage';
import { ScriptStage } from '@/features/project/stages/ScriptStage';
import { StoryboardStage } from '@/features/project/stages/StoryboardStage';
import { ProductionStage } from '@/features/project/stages/ProductionStage';
import { DeferredStage } from '@/features/project/stages/DeferredStage';
import type { ProjectStage } from '@/domain/types';

const STAGES = PROJECT_STAGE_TABS.map((t) => t.value) as ProjectStage[];

/** Artifact-first project workspace: the stage artifact is the center; no chat column. */
export function ProjectWorkspace() {
   const { projectId, stage: stageParam } = useParams();
   const navigate = useNavigate();
   const project = getProject(projectId);

   if (!project) {
      return (
         <div className="flex h-full flex-col">
            <PageHeader title="프로젝트" />
            <EmptyState
               icon={FolderSearch}
               title="프로젝트를 찾을 수 없습니다"
               description="주소가 바뀌었거나 데모 데이터에 없는 프로젝트입니다."
               action={
                  <Button asChild size="sm" variant="secondary">
                     <Link to="/projects">프로젝트 목록</Link>
                  </Button>
               }
            />
         </div>
      );
   }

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
                  <PendingAction label="내보내기" milestone="M3" icon={FileOutput} />
                  <DemoBadge />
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
               <DeferredStage stage="edit" />
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="review" className="h-full overflow-auto">
               <DeferredStage stage="review" />
            </WorkspaceTabPanel>
         </div>
      </WorkspaceTabs>
   );
}
