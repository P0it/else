import { buildApp } from './app';
import { loadConfig } from './config';
import { MigrationError } from './db';

const config = loadConfig();
const app = await buildApp({
   workspace: config.workspace,
   allowedOrigins: config.allowedOrigins,
   approvedRoots: config.defaultRoots,
   logger: true,
   dailySchedule: true,
}).catch((err: unknown) => {
   if (!(err instanceof MigrationError)) throw err;
   // Plain message instead of a stack trace: the owner has to act on it, not debug it.
   console.error(`\n${err.message}\n`);
   process.exit(1);
});

const shutdown = async () => {
   await app.close();
   process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ host: config.host, port: config.port });
app.log.info(`else. api on http://${config.host}:${config.port} · workspace ${config.workspace}`);
