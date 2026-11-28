import { useState } from 'react';
import { FileVideo, PanelRight, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/ui/button';
import { PageHeader } from '@/layouts/PageHeader';
import {
   PROJECT_STAGE_TABS,
   WorkspaceTabList,
   WorkspaceTabPanel,
   WorkspaceTabs,
} from '@/layouts/WorkspaceTabs';
import { Inspector } from '@/layouts/Inspector';
import { SplitPane } from '@/layouts/SplitPane';
import { EmptyState } from '@/patterns/EmptyState';
import { ErrorState } from '@/patterns/ErrorState';
import { StatusChip, STATUS_LABELS, type Status } from '@/patterns/StatusChip';
import { DemoBadge } from '@/patterns/DemoBadge';
import { GallerySection, Specimen } from '@/features/gallery/GallerySection';

function InspectorBody() {
   return (
      <div className="flex flex-col gap-3">
         <dl className="flex flex-col gap-3">
            {[
               ['형식', '16:9 · 00:45'],
               ['소스', '실사 A-roll'],
               ['상태', null],
            ].map(([k, v]) => (
               <div key={k} className="flex items-center justify-between gap-2">
                  <dt className="text-meta text-text-muted">{k}</dt>
                  <dd className="text-body">{v ?? <StatusChip status="waiting" />}</dd>
               </div>
            ))}
         </dl>
         <div className="pt-2">
            <DemoBadge />
         </div>
      </div>
   );
}

export function LayoutSection() {
   const [tab, setTab] = useState('storyboard');
   const [panelOpen, setPanelOpen] = useState(true);
   const [drawerOpen, setDrawerOpen] = useState(false);
   const [autoOpen, setAutoOpen] = useState(false);
   return (
      <GallerySection
         id="layout"
         title="레이아웃"
         evidence="헤더 행 40px·사이드바 244px은 Circle 실측(MEASURED). 인스펙터 320px과 1360px 드로어 전환점은 PROPOSED. 앱 셸 자체는 이 페이지를 감싸고 있는 실제 셸입니다(Ctrl+B로 접힘)."
      >
         <Specimen label="PageHeader · 1행 / 2행">
            <div className="flex flex-col gap-3">
               <div className="overflow-hidden rounded-card border border-border-subtle">
                  <PageHeader
                     title="프로젝트"
                     count={3}
                     actions={
                        <Button size="xs" variant="secondary">
                           <Plus aria-hidden />새 프로젝트
                        </Button>
                     }
                  />
               </div>
               <div className="overflow-hidden rounded-card border border-border-subtle">
                  <WorkspaceTabs value={tab} onValueChange={setTab}>
                     <PageHeader
                        title="비 오는 도시 4am 몽타주"
                        actions={<DemoBadge />}
                        options={<WorkspaceTabList tabs={PROJECT_STAGE_TABS} />}
                     />
                     {PROJECT_STAGE_TABS.map((t) => (
                        <WorkspaceTabPanel
                           key={t.value}
                           value={t.value}
                           className="text-body px-4 py-3 text-text-secondary"
                        >
                           {t.label} 단계 아티팩트 영역 (M1b)
                        </WorkspaceTabPanel>
                     ))}
                  </WorkspaceTabs>
               </div>
            </div>
         </Specimen>

         <Specimen label="Workspace + Inspector (패널 모드, 프레임 900px)">
            <div className="flex h-72 w-[900px] max-w-full overflow-hidden rounded-card border border-border-subtle">
               <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex h-(--header-row) items-center justify-between border-b border-border-subtle px-4">
                     <span className="text-body-lg font-medium">스토리보드</span>
                     <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="인스펙터 토글"
                        onClick={() => setPanelOpen((v) => !v)}
                     >
                        <PanelRight aria-hidden />
                     </Button>
                  </div>
                  <div className="flex-1 p-4">
                     <EmptyState icon={FileVideo} title="샷을 선택하세요" className="py-6" />
                  </div>
               </div>
               <Inspector mode="panel" open={panelOpen} onOpenChange={setPanelOpen} title="Shot 03">
                  <InspectorBody />
               </Inspector>
            </div>
         </Specimen>

         <Specimen label="Inspector 자동 모드 (≥1360px 패널 · 미만 드로어)">
            <div
               className="flex h-40 w-[900px] max-w-full overflow-hidden rounded-card border border-border-subtle"
               data-testid="inspector-auto-frame"
            >
               <div className="flex min-w-0 flex-1 items-center justify-center">
                  <Button variant="outline" size="sm" onClick={() => setAutoOpen(true)}>
                     자동 모드로 열기
                  </Button>
               </div>
               <Inspector open={autoOpen} onOpenChange={setAutoOpen} title="자동 인스펙터">
                  <InspectorBody />
               </Inspector>
            </div>
         </Specimen>

         <div className="grid grid-cols-2 gap-4">
            <Specimen label="Inspector 드로어 모드 (강제)">
               <Button variant="outline" size="sm" onClick={() => setDrawerOpen(true)}>
                  드로어로 열기
               </Button>
               <Inspector
                  mode="drawer"
                  open={drawerOpen}
                  onOpenChange={setDrawerOpen}
                  title="Shot 03"
                  description="데모 인스펙터"
               >
                  <InspectorBody />
               </Inspector>
            </Specimen>
            <Specimen label="SplitPane (키보드로 핸들 조절 가능)">
               <div className="h-40 overflow-hidden rounded-card border border-border-subtle">
                  <SplitPane defaultSizes={[60, 40]} minSizes={[30, 20]}>
                     <div className="text-body flex h-full items-center justify-center text-text-secondary">
                        플레이어
                     </div>
                     <div className="text-body flex h-full items-center justify-center text-text-secondary">
                        트랜스크립트
                     </div>
                  </SplitPane>
               </div>
            </Specimen>
         </div>

         <div className="grid grid-cols-2 gap-4">
            <Specimen label="EmptyState">
               <div className="rounded-card border border-border-subtle">
                  <EmptyState
                     icon={FileVideo}
                     title="아직 가져온 에셋이 없습니다"
                     description="파일을 끌어다 놓거나 가져오기를 누르세요. 원본은 이동하지 않습니다."
                     action={
                        <Button size="sm" variant="secondary">
                           가져오기
                        </Button>
                     }
                  />
               </div>
            </Specimen>
            <Specimen label="ErrorState">
               <ErrorState
                  title="렌더링에 실패했습니다"
                  detail="ffmpeg exited with code 1: Invalid data found when processing input (데모 메시지)"
                  onRetry={() => toast('데모 — 실제 재시도는 실행되지 않았습니다')}
               />
            </Specimen>
         </div>

         <Specimen label="StatusChip · 11개 상태 (아이콘 + 텍스트, 색만으로 구분하지 않음)">
            <div className="flex flex-wrap gap-2">
               {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
                  <StatusChip key={s} status={s} />
               ))}
            </div>
         </Specimen>
      </GallerySection>
   );
}
