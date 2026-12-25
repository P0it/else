import { randomUUID } from 'node:crypto';
import type { Db } from '../db';

const now = () => new Date().toISOString();
const j = <T>(s: string): T => JSON.parse(s) as T;

// ---------- ideas ----------
export type IdeaRow = {
   id: string;
   title: string;
   lane: 'trend' | 'original' | 'experimental';
   medium: 'short' | 'long' | 'vertical';
   status: 'new' | 'saved' | 'rejected';
   pinned: number;
   why: string;
   signal: string | null;
   audience_hypothesis: string | null;
   commercial_evidence: string | null;
   originality: string;
   alternatives: string;
   tags: string;
   cover_asset_id: string | null;
   project_id: string | null;
   created_at: string;
   updated_at: string;
};
type SourceRow = {
   id: string;
   idea_id: string;
   title: string;
   url: string;
   observed_at: string;
   provenance: string;
   metric_label: string | null;
   metric_value: number | null;
   metric_unit: string | null;
   metric_denominator: string | null;
   created_at: string;
};

const sourceDto = (s: SourceRow) => ({
   id: s.id,
   title: s.title,
   url: s.url,
   observedAt: s.observed_at,
   provenance: s.provenance,
   metric: s.metric_label ? { label: s.metric_label, value: s.metric_value, unit: s.metric_unit, denominator: s.metric_denominator } : null,
});
const ideaDto = (r: IdeaRow, sources: SourceRow[]) => ({
   id: r.id,
   title: r.title,
   lane: r.lane,
   medium: r.medium,
   status: r.status,
   pinned: !!r.pinned,
   why: r.why,
   signal: r.signal,
   audienceHypothesis: r.audience_hypothesis,
   commercialEvidence: r.commercial_evidence,
   originality: r.originality,
   alternatives: j<string[]>(r.alternatives),
   tags: j<string[]>(r.tags),
   coverAssetId: r.cover_asset_id,
   projectId: r.project_id,
   sources: sources.map(sourceDto),
   createdAt: r.created_at,
   updatedAt: r.updated_at,
});
export type IdeaDto = ReturnType<typeof ideaDto>;

export type IdeaInput = Partial<{
   title: string;
   lane: IdeaRow['lane'];
   medium: IdeaRow['medium'];
   status: IdeaRow['status'];
   pinned: boolean;
   why: string;
   signal: string | null;
   audienceHypothesis: string | null;
   commercialEvidence: string | null;
   originality: string;
   alternatives: string[];
   tags: string[];
   coverAssetId: string | null;
}>;

// ---------- projects ----------
type ProjectRow = {
   id: string;
   title: string;
   mode: 'idea' | 'raw';
   stage: 'brief' | 'script' | 'storyboard' | 'production' | 'edit' | 'review';
   format: string;
   language: string;
   next_step: string;
   brief: string;
   hooks: string;
   cover_asset_id: string | null;
   idea_id: string | null;
   created_at: string;
   updated_at: string;
};
export type Brief = Partial<Record<'audience' | 'format' | 'length' | 'language' | 'mood' | 'budget' | 'boundaries' | 'reference', string>>;
export type Hook = { id: 'A' | 'B' | 'C'; text: string };

const projectDto = (r: ProjectRow, extra: { assets?: { id: string; role: string }[]; shotCount?: number } = {}) => ({
   id: r.id,
   title: r.title,
   mode: r.mode,
   stage: r.stage,
   format: r.format,
   language: r.language,
   nextStep: r.next_step,
   brief: j<Brief>(r.brief),
   hooks: j<Hook[]>(r.hooks),
   coverAssetId: r.cover_asset_id,
   ideaId: r.idea_id,
   assets: extra.assets ?? [],
   shotCount: extra.shotCount ?? 0,
   createdAt: r.created_at,
   updatedAt: r.updated_at,
});
export type ProjectDto = ReturnType<typeof projectDto>;

// ---------- scripts / shots / candidates ----------
type ScriptRow = { id: string; project_id: string; parent_id: string | null; number: number; text: string; note: string; approved: number; created_at: string };
const scriptDto = (r: ScriptRow) => ({ id: r.id, projectId: r.project_id, parentId: r.parent_id, number: r.number, label: `v${r.number}`, text: r.text, note: r.note, approved: !!r.approved, createdAt: r.created_at });

type ShotRow = {
   id: string;
   project_id: string;
   position: number;
   title: string;
   purpose: string;
   duration_sec: number;
   framing: string;
   motion: string;
   lighting: string;
   audio: string;
   source_type: 'A-roll' | 'B-roll' | '생성형' | '화면 녹화';
   refs: string;
   prompt: string;
   status: 'planned' | 'ready' | 'waiting' | 'imported' | 'approved' | 'failed';
   approved_candidate_id: string | null;
   created_at: string;
   updated_at: string;
};
type CandidateRow = {
   id: string;
   shot_id: string;
   asset_id: string | null;
   provider: string;
   mode: 'manual' | 'adapter';
   prompt: string;
   cost_amount: number | null;
   cost_currency: string | null;
   note: string;
   created_at: string;
};
const candidateDto = (c: CandidateRow) => ({
   id: c.id,
   assetId: c.asset_id,
   provider: c.provider,
   mode: c.mode,
   prompt: c.prompt,
   cost: c.cost_amount === null ? null : { amount: c.cost_amount, currency: c.cost_currency ?? '' },
   note: c.note,
   createdAt: c.created_at,
});
const shotDto = (s: ShotRow, candidates: CandidateRow[]) => ({
   id: s.id,
   projectId: s.project_id,
   position: s.position,
   title: s.title,
   purpose: s.purpose,
   durationSec: s.duration_sec,
   framing: s.framing,
   motion: s.motion,
   lighting: s.lighting,
   audio: s.audio,
   sourceType: s.source_type,
   references: j<string[]>(s.refs),
   prompt: s.prompt,
   status: s.status,
   approvedCandidateId: s.approved_candidate_id,
   candidates: candidates.map(candidateDto),
   updatedAt: s.updated_at,
});
export type ShotInput = Partial<{
   title: string;
   purpose: string;
   durationSec: number;
   framing: string;
   motion: string;
   lighting: string;
   audio: string;
   sourceType: ShotRow['source_type'];
   references: string[];
   prompt: string;
   status: ShotRow['status'];
}>;

export class ConflictError extends Error {}

export function createCreativeRepo(db: Db) {
   const sourcesOf = (ideaId: string) => db.prepare('select * from sources where idea_id = ? order by observed_at desc').all(ideaId) as SourceRow[];
   const ideaRow = (id: string) => db.prepare('select * from ideas where id = ?').get(id) as IdeaRow | undefined;
   const projectRow = (id: string) => db.prepare('select * from projects where id = ?').get(id) as ProjectRow | undefined;
   const shotRow = (id: string) => db.prepare('select * from shots where id = ?').get(id) as ShotRow | undefined;
   const candidatesOf = (shotId: string) => db.prepare('select * from candidates where shot_id = ? order by created_at, rowid').all(shotId) as CandidateRow[];

   const ideaCols: Record<keyof IdeaInput, string> = {
      title: 'title',
      lane: 'lane',
      medium: 'medium',
      status: 'status',
      pinned: 'pinned',
      why: 'why',
      signal: 'signal',
      audienceHypothesis: 'audience_hypothesis',
      commercialEvidence: 'commercial_evidence',
      originality: 'originality',
      alternatives: 'alternatives',
      tags: 'tags',
      coverAssetId: 'cover_asset_id',
   };
   const toCol = (_k: string, v: unknown) => (Array.isArray(v) ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v);

   const repo = {
      // ideas
      listIdeas: () => (db.prepare('select * from ideas order by pinned desc, updated_at desc').all() as IdeaRow[]).map((r) => ideaDto(r, sourcesOf(r.id))),
      getIdea(id: string) {
         const r = ideaRow(id);
         return r && ideaDto(r, sourcesOf(id));
      },
      createIdea(input: IdeaInput & { title: string; lane: IdeaRow['lane'] }) {
         const id = randomUUID();
         const t = now();
         db.prepare(
            `insert into ideas(id, title, lane, medium, why, signal, audience_hypothesis, commercial_evidence, originality, alternatives, tags, created_at, updated_at)
             values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
         ).run(
            id,
            input.title,
            input.lane,
            input.medium ?? 'short',
            input.why ?? '',
            input.signal ?? null,
            input.audienceHypothesis ?? null,
            input.commercialEvidence ?? null,
            input.originality ?? '',
            JSON.stringify(input.alternatives ?? []),
            JSON.stringify(input.tags ?? []),
            t,
            t
         );
         return repo.getIdea(id)!;
      },
      updateIdea(id: string, patch: IdeaInput) {
         if (!ideaRow(id)) return undefined;
         const entries = Object.entries(patch).filter(([k, v]) => v !== undefined && k in ideaCols);
         if (entries.length) {
            const sets = entries.map(([k]) => `${ideaCols[k as keyof IdeaInput]} = ?`).join(', ');
            db.prepare(`update ideas set ${sets}, updated_at = ? where id = ?`).run(...entries.map(([k, v]) => toCol(k, v)), now(), id);
         }
         return repo.getIdea(id);
      },
      deleteIdea: (id: string) => db.prepare('delete from ideas where id = ?').run(id).changes > 0,
      addSource(ideaId: string, s: { title: string; url: string; observedAt: string; provenance: string; metric?: { label: string; value?: number | null; unit?: string; denominator?: string } }) {
         const id = randomUUID();
         db.prepare(
            `insert into sources(id, idea_id, title, url, observed_at, provenance, metric_label, metric_value, metric_unit, metric_denominator, created_at)
             values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
         ).run(id, ideaId, s.title, s.url, s.observedAt, s.provenance, s.metric?.label ?? null, s.metric?.value ?? null, s.metric?.unit ?? null, s.metric?.denominator ?? null, now());
         db.prepare('update ideas set updated_at = ? where id = ?').run(now(), ideaId);
         return sourceDto(db.prepare('select * from sources where id = ?').get(id) as SourceRow);
      },
      deleteSource: (id: string) => db.prepare('delete from sources where id = ?').run(id).changes > 0,
      promoteIdea(id: string, mode: 'idea' | 'raw') {
         const idea = ideaRow(id);
         if (!idea) return undefined;
         if (idea.project_id) throw new ConflictError('이미 프로젝트로 전환된 아이디어입니다');
         return db.transaction(() => {
            const p = repo.createProject({ title: idea.title, mode, ideaId: id, brief: { audience: idea.audience_hypothesis ?? '' }, coverAssetId: idea.cover_asset_id });
            db.prepare("update ideas set project_id = ?, status = 'saved', updated_at = ? where id = ?").run(p.id, now(), id);
            return p;
         })();
      },

      // projects
      listProjects: () =>
         (db.prepare('select * from projects order by updated_at desc').all() as ProjectRow[]).map((r) =>
            projectDto(r, { shotCount: (db.prepare('select count(*) c from shots where project_id = ?').get(r.id) as { c: number }).c })
         ),
      getProject(id: string) {
         const r = projectRow(id);
         if (!r) return undefined;
         const assets = db.prepare('select asset_id id, role from project_assets where project_id = ? order by created_at').all(id) as { id: string; role: string }[];
         const shotCount = (db.prepare('select count(*) c from shots where project_id = ?').get(id) as { c: number }).c;
         return projectDto(r, { assets, shotCount });
      },
      createProject(input: { title: string; mode: 'idea' | 'raw'; ideaId?: string; brief?: Brief; format?: string; language?: string; coverAssetId?: string | null }) {
         const id = randomUUID();
         const t = now();
         // Footage-first projects start in the edit stage: the brief is optional there (owner feedback 2026-12-22).
         const raw = input.mode === 'raw';
         db.prepare(
            `insert into projects(id, title, mode, stage, format, language, brief, idea_id, cover_asset_id, next_step, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
         ).run(id, input.title, input.mode, raw ? 'edit' : 'brief', input.format ?? '', input.language ?? '', JSON.stringify(input.brief ?? {}), input.ideaId ?? null, input.coverAssetId ?? null, raw ? '클립 추가' : '브리프 작성', t, t);
         return repo.getProject(id)!;
      },
      updateProject(id: string, patch: Partial<{ title: string; stage: ProjectRow['stage']; format: string; language: string; nextStep: string; brief: Brief; hooks: Hook[]; coverAssetId: string | null }>) {
         const r = projectRow(id);
         if (!r) return undefined;
         const brief = patch.brief ? JSON.stringify({ ...j<Brief>(r.brief), ...patch.brief }) : r.brief;
         db.prepare(
            'update projects set title = ?, stage = ?, format = ?, language = ?, next_step = ?, brief = ?, hooks = ?, cover_asset_id = ?, updated_at = ? where id = ?'
         ).run(
            patch.title ?? r.title,
            patch.stage ?? r.stage,
            patch.format ?? r.format,
            patch.language ?? r.language,
            patch.nextStep ?? r.next_step,
            brief,
            patch.hooks ? JSON.stringify(patch.hooks) : r.hooks,
            patch.coverAssetId === undefined ? r.cover_asset_id : patch.coverAssetId,
            now(),
            id
         );
         return repo.getProject(id);
      },
      touchProject: (id: string) => db.prepare('update projects set updated_at = ? where id = ?').run(now(), id),
      linkAsset(projectId: string, assetId: string, role = 'reference') {
         db.prepare('insert or ignore into project_assets(project_id, asset_id, role, created_at) values (?, ?, ?, ?)').run(projectId, assetId, role, now());
         repo.touchProject(projectId);
      },
      /** Removes the link only. Assets and their originals are untouched. */
      unlinkAsset: (projectId: string, assetId: string) => db.prepare('delete from project_assets where project_id = ? and asset_id = ?').run(projectId, assetId).changes > 0,

      // scripts
      listScripts: (projectId: string) => (db.prepare('select * from script_versions where project_id = ? order by number desc').all(projectId) as ScriptRow[]).map(scriptDto),
      createScript(projectId: string, input: { text: string; note?: string; parentId?: string }) {
         const id = randomUUID();
         const next = ((db.prepare('select max(number) n from script_versions where project_id = ?').get(projectId) as { n: number | null }).n ?? 0) + 1;
         db.prepare('insert into script_versions(id, project_id, parent_id, number, text, note, created_at) values (?, ?, ?, ?, ?, ?, ?)').run(
            id,
            projectId,
            input.parentId ?? null,
            next,
            input.text,
            input.note ?? '',
            now()
         );
         repo.touchProject(projectId);
         return scriptDto(db.prepare('select * from script_versions where id = ?').get(id) as ScriptRow);
      },
      /** Exactly one approved version per project; writing new versions never changes approval. */
      approveScript(id: string) {
         const r = db.prepare('select * from script_versions where id = ?').get(id) as ScriptRow | undefined;
         if (!r) return undefined;
         db.transaction(() => {
            db.prepare('update script_versions set approved = 0 where project_id = ?').run(r.project_id);
            db.prepare('update script_versions set approved = 1 where id = ?').run(id);
         })();
         repo.touchProject(r.project_id);
         return scriptDto(db.prepare('select * from script_versions where id = ?').get(id) as ScriptRow);
      },

      // shots
      listShots: (projectId: string) =>
         (db.prepare('select * from shots where project_id = ? order by position, created_at').all(projectId) as ShotRow[]).map((s) => shotDto(s, candidatesOf(s.id))),
      getShot(id: string) {
         const s = shotRow(id);
         return s && shotDto(s, candidatesOf(id));
      },
      createShot(projectId: string, input: ShotInput & { title: string }) {
         const id = randomUUID();
         const pos = ((db.prepare('select max(position) p from shots where project_id = ?').get(projectId) as { p: number | null }).p ?? -1) + 1;
         const t = now();
         db.prepare(
            `insert into shots(id, project_id, position, title, purpose, duration_sec, framing, motion, lighting, audio, source_type, refs, prompt, status, created_at, updated_at)
             values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
         ).run(
            id,
            projectId,
            pos,
            input.title,
            input.purpose ?? '',
            input.durationSec ?? 3,
            input.framing ?? '',
            input.motion ?? '',
            input.lighting ?? '',
            input.audio ?? '',
            input.sourceType ?? 'B-roll',
            JSON.stringify(input.references ?? []),
            input.prompt ?? '',
            input.status ?? 'planned',
            t,
            t
         );
         repo.touchProject(projectId);
         return repo.getShot(id)!;
      },
      updateShot(id: string, patch: ShotInput) {
         const s = shotRow(id);
         if (!s) return undefined;
         const cols: Record<keyof ShotInput, string> = {
            title: 'title',
            purpose: 'purpose',
            durationSec: 'duration_sec',
            framing: 'framing',
            motion: 'motion',
            lighting: 'lighting',
            audio: 'audio',
            sourceType: 'source_type',
            references: 'refs',
            prompt: 'prompt',
            status: 'status',
         };
         const entries = Object.entries(patch).filter(([k, v]) => v !== undefined && k in cols);
         if (entries.length) {
            db.prepare(`update shots set ${entries.map(([k]) => `${cols[k as keyof ShotInput]} = ?`).join(', ')}, updated_at = ? where id = ?`).run(
               ...entries.map(([k, v]) => toCol(k, v)),
               now(),
               id
            );
            repo.touchProject(s.project_id);
         }
         return repo.getShot(id);
      },
      /** ids must be exactly the project's shots (each once). */
      reorderShots(projectId: string, ids: string[]) {
         const current = (db.prepare('select id from shots where project_id = ?').all(projectId) as { id: string }[]).map((r) => r.id);
         if (ids.length !== current.length || new Set(ids).size !== ids.length || !ids.every((i) => current.includes(i))) return false;
         db.transaction(() => ids.forEach((id, i) => db.prepare('update shots set position = ?, updated_at = ? where id = ?').run(i, now(), id)))();
         repo.touchProject(projectId);
         return true;
      },
      deleteShot(id: string) {
         const s = shotRow(id);
         if (!s) return false;
         db.prepare('delete from shots where id = ?').run(id);
         repo.touchProject(s.project_id);
         return true;
      },
      addCandidate(shotId: string, input: { provider: string; prompt?: string; assetId?: string | null; note?: string; cost?: { amount: number; currency: string } | null }) {
         const s = shotRow(shotId);
         if (!s) return undefined;
         const id = randomUUID();
         db.prepare('insert into candidates(id, shot_id, asset_id, provider, prompt, cost_amount, cost_currency, note, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
            id,
            shotId,
            input.assetId ?? null,
            input.provider,
            input.prompt ?? s.prompt,
            input.cost?.amount ?? null,
            input.cost?.currency ?? null,
            input.note ?? '',
            now()
         );
         if (s.status !== 'approved') db.prepare("update shots set status = 'imported', updated_at = ? where id = ?").run(now(), shotId);
         repo.touchProject(s.project_id);
         return candidateDto(db.prepare('select * from candidates where id = ?').get(id) as CandidateRow);
      },
      approveCandidate(shotId: string, candidateId: string) {
         const s = shotRow(shotId);
         const c = db.prepare('select * from candidates where id = ? and shot_id = ?').get(candidateId, shotId) as CandidateRow | undefined;
         if (!s || !c) return undefined;
         db.prepare("update shots set approved_candidate_id = ?, status = 'approved', updated_at = ? where id = ?").run(candidateId, now(), shotId);
         repo.touchProject(s.project_id);
         return repo.getShot(shotId);
      },
   };
   return repo;
}

export type CreativeRepo = ReturnType<typeof createCreativeRepo>;
