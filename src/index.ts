import { CatalogRepository } from './catalog/repository.js';
import { loadConfig } from './config.js';
import { createHttpApplication } from './http/app.js';
import { SkillsService } from './skills/service.js';
import { SERVICE_NAME, SERVICE_VERSION } from './version.js';

const config = loadConfig();
const repository = new CatalogRepository({
  baseUrl: config.catalogBaseUrl,
  cacheTtlMs: config.catalogCacheTtlMs,
  timeoutMs: config.upstreamTimeoutMs,
});
const service = new SkillsService(repository);
const application = createHttpApplication(config, service);
const address = await application.start();

console.log(
  JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'info',
    event: 'started',
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    address: address.href,
  }),
);

let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'stopping',
      signal,
    }),
  );
  await application.stop();
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void shutdown(signal).catch(() => {
      process.exitCode = 1;
    });
  });
}
