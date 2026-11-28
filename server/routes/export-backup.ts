import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CreativeRepo } from '../creative/repo';
import type { AssetRepo } from '../assets/repo';
import type { AppContext } from '../context';

const BRIEF_LABELS: [string, string][] = [
   ['audience', '대상 시청자'],
   ['format', '형식'],
   ['length', '길이'],
   ['language', '언어'],
   ['mood', '무드'],
   ['budget', '예산'],
   ['boundaries', '창작 경계'],
];
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
/** Folder-safe slug that keeps Korean letters (strips Windows-reserved and control characters). */
// eslint-disable-next-line no-control-regex
const slug = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';

export function registerExportBackupRoutes(app: FastifyInstance, ctx: AppContext, repo: CreativeRepo, assets: AssetRepo) {
   /** Manual export (PRD FR-02): editable Markdown brief + prompts and a full JSON snapshot. Writes only inside workspace/exports. */
   app.post('/api/projects/:id/export', async (req, reply) => {
      const p = z.object({ id: z.string().uuid() }).safeParse(req.params);
      const project = p.success ? repo.getProject(p.data.id) : undefined;
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const scripts = repo.listScripts(project.id);
      const shots = repo.listShots(project.id);
      const approved = scripts.find((s) => s.approved);
      const linked = project.assets.map((a) => ({ ...a, path: assets.get(a.id)?.path ?? null }));

      const folder = path.join(ctx.layout.exports, `${slug(project.title)}-${stamp()}`);
      mkdirSync(folder, { recursive: true });

      const briefMd = [
         `# ${project.title}`,
         '',
         ...BRIEF_LABELS.map(([k, label]) => `- ${label}: ${project.brief[k as keyof typeof project.brief] ?? ''}`),
         '',
         '## 훅',
         ...(project.hooks.length ? project.hooks.map((h) => `- ${h.id}: ${h.text}`) : ['- (없음)']),
         '',
         `## 스크립트 ${approved ? `(${approved.label}, 승인됨)` : '(승인된 버전 없음)'}`,
         '',
         approved?.text ?? '',
         '',
      ].join('\n');
      const promptsMd = [
         `# ${project.title} — 샷 프롬프트`,
         '',
         ...shots.flatMap((s, i) => [
            `## ${String(i + 1).padStart(2, '0')}. ${s.title} (${s.durationSec}초, ${s.sourceType})`,
            '',
            [s.framing && `프레이밍: ${s.framing}`, s.motion && `움직임: ${s.motion}`, s.lighting && `조명: ${s.lighting}`, s.audio && `오디오: ${s.audio}`].filter(Boolean).join(' · '),
            '',
            '```',
            s.prompt,
            '```',
            '',
         ]),
      ].join('\n');

      writeFileSync(path.join(folder, 'brief.md'), briefMd, 'utf8');
      writeFileSync(path.join(folder, 'prompts.md'), promptsMd, 'utf8');
      writeFileSync(
         path.join(folder, 'project.json'),
         JSON.stringify({ format: 'else.project/v1', exportedAt: new Date().toISOString(), project, scripts, shots, linkedAssets: linked }, null, 2),
         'utf8'
      );
      return reply.code(201).send({ folder, files: ['brief.md', 'prompts.md', 'project.json'] });
   });

   /** Consistent online backup (SQLite backup API) into workspace/backups. Restoring is a CLI step with the server stopped. */
   app.post('/api/backups', async (_req, reply) => {
      const file = path.join(ctx.layout.backups, `else-${stamp()}-manual.db`);
      await ctx.db.backup(file);
      return reply.code(201).send({ file, sizeBytes: statSync(file).size });
   });

   app.get('/api/backups', async () => ({
      backups: readdirSync(ctx.layout.backups)
         .filter((n) => n.endsWith('.db'))
         .map((name) => {
            const st = statSync(path.join(ctx.layout.backups, name));
            return { name, sizeBytes: st.size, createdAt: st.mtime.toISOString() };
         })
         .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      folder: ctx.layout.backups,
   }));
}
