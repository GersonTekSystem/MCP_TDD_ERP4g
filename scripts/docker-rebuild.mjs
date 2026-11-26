import { spawnSync } from 'node:child_process';
import console from 'node:console';
import { get } from 'node:http';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';

const image = 'mcp-tdd-erp4g:dev';
const container = 'mcp-tdd-erp4g';
const port = '127.0.0.1:3100:3000';
const healthUrl = 'http://127.0.0.1:3100/health';
const mcpUrl = 'http://127.0.0.1:3100/mcp';

function run(command, args) {
  console.log('> ' + command + ' ' + args.join(' '));
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) {
    throw new Error(command + ' terminou com código ' + (result.status ?? 'desconhecido'));
  }
}

function containerExists() {
  return (
    spawnSync('docker', ['container', 'inspect', container], {
      stdio: 'ignore',
    }).status === 0
  );
}

function healthIsReady() {
  return new Promise((resolve) => {
    const request = get(healthUrl, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.setTimeout(1_000, () => request.destroy());
    request.on('error', () => resolve(false));
  });
}

async function waitForHealth() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await healthIsReady()) return;
    await delay(500);
  }
  throw new Error('health check não respondeu em ' + healthUrl);
}

try {
  run('docker', ['build', '-t', image, '.']);
  if (containerExists()) run('docker', ['rm', '-f', container]);
  run('docker', ['run', '-d', '--name', container, '-p', port, image]);
  await waitForHealth();

  run(process.execPath, ['scripts/smoke.mjs', mcpUrl, 'live']);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
