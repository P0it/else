import { useCallback, useRef, useState, type DragEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/ui/button';
import { Progress } from '@/ui/progress';
import { ACTIVE_JOB, ApiError, api, uploadAsset, type ImportSummary, type JobDetail } from '@/lib/api';

export const UPLOAD_ACCEPT = 'video/*,image/*,audio/*';

export type UploadState = { name: string; index: number; total: number; phase: 'uploading' | 'importing'; fraction: number | null };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForJob(id: string): Promise<JobDetail> {
   for (;;) {
      const job = await api.job(id);
      if (!ACTIVE_JOB.includes(job.status)) return job;
      await sleep(700);
   }
}

/**
 * Uploads dropped/picked files one by one, then waits for each import job, so callers get the asset ids that
 * actually landed in the library. Progress is the browser's real upload progress; importing has no percentage.
 */
export function useUploader(onDone?: (assetIds: string[]) => void) {
   const qc = useQueryClient();
   const [state, setState] = useState<UploadState | null>(null);
   const [error, setError] = useState<string | null>(null);
   const busy = useRef(false);

   const upload = useCallback(
      async (files: File[]) => {
         if (busy.current || files.length === 0) return;
         busy.current = true;
         setError(null);
         const ids: string[] = [];
         const problems: string[] = [];
         for (const [index, file] of files.entries()) {
            const base = { name: file.name, index, total: files.length };
            try {
               setState({ ...base, phase: 'uploading', fraction: 0 });
               const r = await uploadAsset(file, (fraction) => setState({ ...base, phase: 'uploading', fraction }));
               if ('duplicate' in r) {
                  ids.push(r.assetId);
                  continue;
               }
               void qc.invalidateQueries({ queryKey: ['jobs'] });
               setState({ ...base, phase: 'importing', fraction: null });
               const job = await waitForJob(r.jobId);
               const out = job.output as ImportSummary | null;
               if (job.status !== 'succeeded' || !out?.assetIds?.length) problems.push(`${file.name}: ${job.error ?? '가져오지 못했습니다'}`);
               else ids.push(...out.assetIds);
            } catch (e) {
               problems.push(`${file.name}: ${e instanceof ApiError ? e.message : String(e)}`);
            }
         }
         busy.current = false;
         setState(null);
         await qc.invalidateQueries({ queryKey: ['assets'] });
         void qc.invalidateQueries({ queryKey: ['jobs'] });
         if (problems.length) setError(problems.join('\n'));
         if (ids.length) {
            toast(`라이브러리에 ${ids.length}개를 넣었습니다`);
            onDone?.(ids);
         }
      },
      [qc, onDone]
   );
   return { upload, state, error, busy: state !== null };
}

/** Drag-and-drop of files from Finder/Explorer onto an area. */
export function useFileDrop(onFiles: (files: File[]) => void, disabled = false) {
   const [over, setOver] = useState(false);
   const depth = useRef(0);
   const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
   return {
      over,
      handlers: {
         onDragEnter: (e: DragEvent) => {
            if (disabled || !hasFiles(e)) return;
            e.preventDefault();
            depth.current++;
            setOver(true);
         },
         onDragOver: (e: DragEvent) => {
            if (disabled || !hasFiles(e)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
         },
         onDragLeave: (e: DragEvent) => {
            if (disabled || !hasFiles(e)) return;
            depth.current = Math.max(0, depth.current - 1);
            if (depth.current === 0) setOver(false);
         },
         onDrop: (e: DragEvent) => {
            if (disabled || !hasFiles(e)) return;
            e.preventDefault();
            depth.current = 0;
            setOver(false);
            onFiles(Array.from(e.dataTransfer.files));
         },
      },
   };
}

/** "파일 올리기" button with a hidden file input. */
export function UploadButton({ onFiles, disabled, size = 'xs', variant = 'secondary' }: { onFiles: (files: File[]) => void; disabled?: boolean; size?: 'xs' | 'sm'; variant?: 'secondary' | 'default' }) {
   const input = useRef<HTMLInputElement>(null);
   return (
      <>
         <input
            ref={input}
            type="file"
            multiple
            accept={UPLOAD_ACCEPT}
            className="hidden"
            data-testid="upload-input"
            onChange={(e) => {
               const files = Array.from(e.target.files ?? []);
               e.target.value = '';
               onFiles(files);
            }}
         />
         <Button size={size} variant={variant} disabled={disabled} onClick={() => input.current?.click()}>
            <Upload aria-hidden />
            파일 올리기
         </Button>
      </>
   );
}

/** Live status of an upload batch: real upload percentage, then "가져오는 중" while the import job runs. */
export function UploadStatus({ state, error }: { state: UploadState | null; error: string | null }) {
   if (!state && !error) return null;
   return (
      <div className="flex flex-col gap-1.5" aria-live="polite">
         {state && (
            <>
               <p className="text-meta flex items-center gap-1.5 text-text-secondary">
                  <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
                  <span className="min-w-0 truncate">
                     {state.total > 1 ? `${state.index + 1}/${state.total} · ` : ''}
                     {state.name} {state.phase === 'uploading' ? `올리는 중 ${Math.round((state.fraction ?? 0) * 100)}%` : '가져오는 중 (해시·썸네일)'}
                  </span>
               </p>
               {state.phase === 'uploading' && <Progress value={Math.round((state.fraction ?? 0) * 100)} aria-label="올리기 진행률" />}
            </>
         )}
         {error && (
            <p role="alert" className="text-meta whitespace-pre-line text-danger">
               {error}
            </p>
         )}
      </div>
   );
}
