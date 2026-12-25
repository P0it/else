import Fastify, { type FastifyInstance } from 'fastify';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerSecurity } from './security';
import { ensureWorkspace } from './workspace';
import { migrate, openDb } from './db';
import { loadSettings } from './settings';
import { createToolsCache } from './tools';
import { registerSettingsRoutes } from './routes/settings';
import type { AppContext } from './context';
import { createJobQueue } from './jobs/queue';
import { selftestHandler } from './jobs/handlers/selftest';
import { registerJobRoutes } from './routes/jobs';
import { registerAssetRoutes } from './routes/assets';
import { createAssetRepo } from './assets/repo';
import { importAssetsHandler } from './jobs/handlers/import-assets';
import { registerCreativeRoutes } from './routes/creative';
import { createCreativeRepo } from './creative/repo';
import { registerExportBackupRoutes } from './routes/export-backup';
import { registerEditRoutes } from './routes/edit';
import { createEditRepo } from './edit/repo';
import { renderEditHandler } from './jobs/handlers/render-edit';
import { previewEditHandler } from './jobs/handlers/preview-edit';
import { silenceEditHandler } from './jobs/handlers/silence-edit';
import { exportRenderHandler } from './jobs/handlers/export-render';
import { transcribeEditHandler } from './jobs/handlers/transcribe-edit';
import { voiceTtsHandler } from './jobs/handlers/voice-tts';
import { listVoices, ttsEngine, type TtsEngine, type TtsVoice } from './voice/tts';
import { createReviewRepo } from './review/repo';
import { registerReviewRoutes } from './routes/review';
import { agentDirectorHandler } from './jobs/handlers/agent-director';
import { createAgentRepo } from './agent/repo';
import { createSdkRunner } from './agent/runtime';
import { fakeAgentRunner } from './agent/fake-runner';
import { agentScoutHandler } from './jobs/handlers/agent-scout';
import { createScoutRepo } from './scout/repo';
import { registerScoutRoutes } from './routes/scout';
import { createMonidClient, type SocialClient } from './social/monid';
import { fakeSocialClient } from './social/fake';
import { createDailyRepo, DAILY_JOB, dailyRadarHandler, scheduleDailyRadar } from './radar/daily';
import { registerRadarRoutes } from './routes/radar';
import type { ThumbFetcher } from './radar/thumbs';
import { fakeTrendsFetcher, type TrendsFetcher } from './radar/trends';
import { fakeThumbFetcher } from './social/fake';
import type { AgentRunner } from './agent/types';
import { registerAgentRoutes } from './routes/agent';

export type AppOptions = {
   workspace: string;
   allowedOrigins: string[];
   /** Default approved roots, seeded on first boot only. */
   approvedRoots: string[];
   logger?: boolean;
   toolsEnv?: NodeJS.ProcessEnv;
   /** Fonts for burned-in captions (default: the bundled Pretendard OTFs). */
   fontsDir?: string;
   /** Local speech synthesis engine (default: by OS). null disables it (tests). */
   ttsEngine?: TtsEngine | null;
   /** Agent loop runner. Default: Claude Agent SDK on the subscription; ELSE_AGENT_FAKE=1 selects the deterministic demo runner. */
   agentRunner?: AgentRunner;
   /** Public social data (Monid free tier). Default: the Monid CLI; ELSE_AGENT_FAKE=1 selects demo data. */
   socialClient?: SocialClient;
   /** Daily radar auto-pull (once a day while the app runs). Off unless asked: the app (main.ts) turns it on, tests leave it off. */
   dailySchedule?: boolean;
   /** Thumbnail downloader for the daily radar (tests and demo mode use a local one). */
   thumbFetcher?: ThumbFetcher;
   /** Today's topics for the daily radar. Default: Google Trends RSS; ELSE_AGENT_FAKE=1 selects demo topics. */
   trendsFetcher?: TrendsFetcher;
};

const DEFAULT_FONTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'pretendard', 'dist', 'public', 'static');
export const WHISPER_MODEL_FILE = 'ggml-small.bin';

export const VERSION = '0.11.0-m4c';

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
   const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 1024 * 1024 });
   registerSecurity(app, opts.allowedOrigins);

   const layout = ensureWorkspace(opts.workspace);
   const db = openDb(layout.dbFile);
   const migration = migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
   if (migration.applied.length) app.log.info({ migration }, 'migrations applied');

   const ctx: AppContext = {
      db,
      layout,
      settings: loadSettings(db, { approvedRoots: opts.approvedRoots }),
      tools: createToolsCache({ env: opts.toolsEnv ?? process.env }),
      mediaRoots: () => [...ctx.settings.approvedRoots, layout.generated, layout.uploads],
   };

   const env = opts.toolsEnv ?? process.env;
   /** Local whisper.cpp model: ELSE_WHISPER_MODEL, else workspace/models/ggml-small.bin. Never downloaded by the app. */
   const whisperModel = () => {
      const p = env.ELSE_WHISPER_MODEL || path.join(layout.models, WHISPER_MODEL_FILE);
      return existsSync(p) ? p : undefined;
   };
   /** OS voices, listed once per process (installing a voice needs an app restart to show up). */
   const engine = opts.ttsEngine === undefined ? ttsEngine() : opts.ttsEngine;
   let voiceList: Promise<TtsVoice[]> | null = null;
   const voices = (signal: AbortSignal) => {
      if (!engine) return Promise.resolve([]);
      voiceList ??= listVoices(engine, signal).catch((e) => {
         voiceList = null;
         throw e;
      });
      return voiceList;
   };
   const assets = createAssetRepo(db);
   const edits = createEditRepo(db);
   const review = createReviewRepo(db);
   const creative = createCreativeRepo(db);
   const agents = createAgentRepo(db);
   const scout = createScoutRepo(db);
   const runner = opts.agentRunner ?? (env.ELSE_AGENT_FAKE === '1' ? fakeAgentRunner : createSdkRunner(env));
   const daily = createDailyRepo(db);
   const social = opts.socialClient ?? (env.ELSE_AGENT_FAKE === '1' ? fakeSocialClient : createMonidClient(env));
   const queue = createJobQueue(
      db,
      {
         'tools.selftest': selftestHandler(env),
         'assets.import': importAssetsHandler({ repo: assets, thumbsDir: layout.thumbs, roots: () => [...ctx.settings.approvedRoots, layout.uploads], env }),
         'edit.render': renderEditHandler({ edits, assets, rendersDir: layout.renders, fontsDir: opts.fontsDir ?? DEFAULT_FONTS, roots: ctx.mediaRoots, env }),
         'edit.preview': previewEditHandler({ assets, previewsDir: layout.previews, fontsDir: opts.fontsDir ?? DEFAULT_FONTS, roots: ctx.mediaRoots, env }),
         'edit.silence': silenceEditHandler({ edits, assets, tempDir: layout.temp, roots: ctx.mediaRoots, env }),
         'edit.transcribe': transcribeEditHandler({ edits, assets, tempDir: layout.temp, model: () => whisperModel(), roots: ctx.mediaRoots, env }),
         'voice.tts': voiceTtsHandler({ assets, creative, engine, voices, generatedDir: layout.generated, tempDir: layout.temp, thumbsDir: layout.thumbs, env }),
         'review.export': exportRenderHandler({
            edits,
            review,
            creative,
            assets,
            rendersDir: layout.renders,
            exportsDir: layout.exports,
            roots: () => ctx.settings.approvedRoots,
            env,
            ffmpegVersion: async () => (await ctx.tools()).ffmpeg.version,
         }),
         'agent.director': agentDirectorHandler({ creative, agents, runner }),
         'agent.scout': agentScoutHandler({ scout, agents, runner, client: social }),
         [DAILY_JOB]: dailyRadarHandler({
            daily,
            client: social,
            thumbsDir: layout.thumbs,
            fetchThumb: opts.thumbFetcher ?? (env.ELSE_AGENT_FAKE === '1' ? fakeThumbFetcher : undefined),
            fetchTrends: opts.trendsFetcher ?? (env.ELSE_AGENT_FAKE === '1' ? fakeTrendsFetcher : undefined),
         }),
      },
      { onCancelWaiting: (jobId) => agents.rejectPendingForJob(jobId, 'owner') }
   );
   const interrupted = queue.recoverInterrupted();
   if (interrupted) app.log.warn({ interrupted }, 'jobs marked interrupted after restart');
   queue.start();
   const stopDaily = opts.dailySchedule !== true ? () => undefined : scheduleDailyRadar({ daily, enqueue: (day) => queue.enqueue(DAILY_JOB, { day }) });

   app.addHook('onClose', async () => {
      stopDaily();
      queue.abortAll();
      db.close();
   });

   app.get('/api/health', async () => ({ ok: true, version: VERSION }));
   // Lightweight state-changing endpoint used to verify the Origin guard end-to-end.
   app.post('/api/health/ping', async () => ({ ok: true }));

   registerSettingsRoutes(app, ctx);
   registerJobRoutes(app, queue);
   registerAssetRoutes(app, ctx, assets, queue);
   registerCreativeRoutes(app, creative, assets);
   registerExportBackupRoutes(app, ctx, creative, assets);
   registerEditRoutes(app, ctx, creative, edits, assets, queue, whisperModel, { engine, voices });
   registerReviewRoutes(app, ctx, creative, edits, review, queue);
   registerAgentRoutes(app, { db, creative, agents, queue });
   registerScoutRoutes(app, { db, creative, scout, queue });
   registerRadarRoutes(app, { daily, scout, creative, queue, thumbsDir: layout.thumbs, client: social });
   return app;
}
