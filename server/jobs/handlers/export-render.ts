import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import type { JobHandler } from '../queue';
import type { AssetRepo } from '../../assets/repo';
import type { CreativeRepo } from '../../creative/repo';
import type { EditRepo } from '../../edit/repo';
import type { ReviewRepo } from '../../review/repo';
import { hashFile, probeMedia } from '../../assets/media-info';
import { resolveInsideRoots } from '../../paths';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';
import { slug, stamp } from '../../names';
import { PRESETS } from '../../edit/edl';
import { toSrt } from '../../edit/captions';

type Deps = {
   edits: EditRepo;
   review: ReviewRepo;
   creative: CreativeRepo;
   assets: AssetRepo;
   rendersDir: string;
   exportsDir: string;
   roots: () => string[];
   env: NodeJS.ProcessEnv;
   ffmpegVersion: () => Promise<string | undefined>;
};
/** target 'workspace' = workspace/exports; otherwise an absolute folder inside an approved root. */
export type ExportInput = { projectId: string; renderId: string; target: string };

/** Resolves the base output folder; only the workspace exports folder or a folder inside approved roots. */
export async function resolveExportBase(target: string, exportsDir: string, roots: string[]) {
   if (target === 'workspace') return exportsDir;
   const real = await resolveInsideRoots(target, roots);
   if (!(await stat(real)).isDirectory()) throw new Error('내보낼 위치가 폴더가 아닙니다');
   return real;
}

/**
 * review.export — copies an approved render into a new folder (never overwrites), verifies the copy
 * (sha256 equal to the render, ffprobe size/duration/audio), and writes manifest.json with sources,
 * prompts, providers, recorded costs and the approval checklist. A failed run removes only the folder it created.
 */
export function exportRenderHandler(deps: Deps): JobHandler {
   return async ({ jobId, input, signal, log, progress }) => {
      const { projectId, renderId, target } = input as ExportInput;
      const render = deps.edits.getRender(renderId);
      if (!render || render.project_id !== projectId) throw new Error('렌더를 찾을 수 없습니다');
      if (!render.approved_at) throw new Error('승인되지 않은 렌더는 내보낼 수 없습니다. 리뷰에서 먼저 승인하세요');
      const project = deps.creative.getProject(projectId)!;
      const version = deps.edits.getVersion(render.edit_version_id)!;
      const renderDto = deps.edits.renderDto(render);
      const source = path.join(deps.rendersDir, path.basename(render.file));
      if (!existsSync(source)) throw new Error('렌더 파일이 작업 폴더에 없습니다');
      const ffprobe = locateTool('ffprobe', deps.env);
      if (!ffprobe) throw new Error(`ffprobe를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);

      const base = await resolveExportBase(target, deps.exportsDir, deps.roots());
      const name = `${slug(project.title)}-${version.label ?? 'v'}-${render.preset.replace(':', 'x')}`;
      const folder = path.join(base, `${name}-${stamp()}`);
      if (existsSync(folder)) throw new Error('같은 이름의 내보내기 폴더가 이미 있습니다. 잠시 후 다시 시도하세요');
      mkdirSync(folder);
      const videoName = `${name}.mp4`;
      const out = path.join(folder, videoName);
      log('info', `내보내기 위치: ${folder}`);
      try {
         progress(0);
         await pipeline(createReadStream(source), createWriteStream(out, { flags: 'wx' }), { signal });
         progress(0.4);
         const [srcHash, outHash] = [await hashFile(source, signal), await hashFile(out, signal)];
         if (srcHash !== outHash) throw new Error('복사본의 해시가 렌더와 다릅니다');
         progress(0.7);
         const info = await probeMedia(ffprobe, out, signal);
         const spec = PRESETS[render.preset];
         const problems = [
            info.width === spec.width && info.height === spec.height ? null : `해상도 ${info.width}x${info.height} (기대값 ${spec.width}x${spec.height})`,
            info.durationSec !== undefined && Math.abs(info.durationSec - render.duration_sec) <= 0.05 ? null : `길이 ${info.durationSec}초 (렌더 ${render.duration_sec}초)`,
            info.audioCodec ? null : '오디오 스트림 없음',
         ].filter(Boolean);
         if (problems.length) throw new Error(`내보낸 파일 검증 실패: ${problems.join(', ')}`);

         const shots = deps.creative.listShots(projectId);
         const usedBy = new Map<string, { shot: string; provider: string; mode: string; prompt: string; cost: { amount: number; currency: string } | null }[]>();
         for (const s of shots) {
            const c = s.candidates.find((x) => x.id === s.approvedCandidateId);
            if (c?.assetId) usedBy.set(c.assetId, [...(usedBy.get(c.assetId) ?? []), { shot: s.title, provider: c.provider, mode: c.mode, prompt: c.prompt, cost: c.cost }]);
         }
         const allCandidates = shots.flatMap((s) => s.candidates);
         const totals: Record<string, number> = {};
         for (const c of allCandidates) if (c.cost) totals[c.cost.currency] = (totals[c.cost.currency] ?? 0) + c.cost.amount;
         const size = statSync(out).size;
         // Sidecar captions (output timeline) for platforms that take a caption file.
         const srtName = version.captions.length ? `${name}.srt` : null;
         if (srtName) writeFileSync(path.join(folder, srtName), toSrt(version.captions), { encoding: 'utf8', flag: 'wx' });
         const manifest = {
            format: 'else.export/v1',
            exportedAt: new Date().toISOString(),
            project: { id: project.id, title: project.title, mode: project.mode, brief: project.brief },
            approval: { approvedAt: render.approved_at, ...renderDto.approval, coversLatestEdit: !renderDto.needsReapproval },
            render: {
               id: render.id,
               preset: render.preset,
               fit: render.fit,
               width: render.width,
               height: render.height,
               durationSec: render.duration_sec,
               captionsBurned: !!render.captions_burned,
               loudness: render.loudness === 'platform' ? 'EBU R128 -14 LUFS, -1.5 dBTP' : 'off',
               renderedAt: render.created_at,
            },
            editVersion: {
               id: version.id,
               label: version.label,
               clips: version.clips.map((c, i) => {
                  const a = deps.assets.get(c.assetId);
                  return {
                     order: i + 1,
                     inSec: c.inSec,
                     outSec: c.outSec,
                     source: a ? { assetId: a.id, name: path.basename(a.path), path: a.path, sha256: a.hash, kind: a.kind, rights: a.rights } : { assetId: c.assetId, missing: true },
                     shots: usedBy.get(c.assetId) ?? [],
                  };
               }),
               // Narration (recorded, synthesized or from an outside voice service) and music: source, rights note, placement.
               audio: version.audio.map((t) => {
                  const a = deps.assets.get(t.assetId);
                  return {
                     role: t.role,
                     startSec: t.startSec,
                     inSec: t.inSec,
                     outSec: t.outSec,
                     gainDb: t.gainDb,
                     source: a ? { assetId: a.id, name: path.basename(a.path), path: a.path, sha256: a.hash, kind: a.kind, rights: a.rights } : { assetId: t.assetId, missing: true },
                  };
               }),
               mix: version.mix,
            },
            costs: {
               note: '실제로 기록된 비용만 합산합니다. 기록되지 않은 후보는 unrecordedCandidates에 셉니다.',
               recordedTotals: totals,
               recordedCandidates: allCandidates.filter((c) => c.cost).length,
               unrecordedCandidates: allCandidates.filter((c) => !c.cost).length,
            },
            tools: { ffmpeg: (await deps.ffmpegVersion()) ?? null },
            files: [
               { name: videoName, sizeBytes: size, sha256: outHash, width: info.width, height: info.height, durationSec: info.durationSec, audioCodec: info.audioCodec },
               ...(srtName ? [{ name: srtName, captions: version.captions.length }] : []),
            ],
         };
         writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2), { encoding: 'utf8', flag: 'wx' });

         const id = randomUUID();
         deps.review.insertExport({ id, project_id: projectId, render_id: render.id, edit_version_id: version.id, job_id: jobId, folder, file: videoName, sha256: outHash, size_bytes: size });
         progress(1);
         log('info', `검증 통과: 해시 일치, ${info.width}x${info.height}, ${info.durationSec?.toFixed(2)}초`);
         return { exportId: id, folder, files: [videoName, ...(srtName ? [srtName] : []), 'manifest.json'] };
      } catch (e) {
         // Only the folder this run created (new, timestamped) is removed; nothing else in the target is touched.
         rmSync(folder, { recursive: true, force: true });
         throw e;
      }
   };
}
