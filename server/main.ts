import { buildApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = await buildApp({
   workspace: config.workspace,
   allowedOrigins: config.allowedOrigins,
   approvedRoots: config.defaultRoots,
   logger: true,
});

const shutdown = async () => {
   await app.close();
   process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ host: config.host, port: config.port });
app.log.info(`else. api on http://${config.host}:${config.port} · workspace ${config.workspace}`);
