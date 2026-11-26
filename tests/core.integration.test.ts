import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, type TestContext } from 'node:test';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

import { fetchBytes } from '../src/catalog/fetch.js';
import { CatalogRepository } from '../src/catalog/repository.js';
import { parseCatalog } from '../src/catalog/schema.js';
import { type Config, loadConfig } from '../src/config.js';
import { ServiceError } from '../src/errors.js';
import { createHttpApplication } from '../src/http/app.js';
import { SkillsService } from '../src/skills/service.js';
import {
  parseKnowledgeIndex,
  searchKnowledgeInputSchema,
  getKnowledgeDocumentInputSchema,
  getKnowledgeContextInputSchema,
} from '../src/knowledge/schema.js';

const digest = (value: string | Uint8Array): string =>
  createHash('sha256').update(value).digest('hex');

interface SmokeModule {
  validateToolSet(tools: Array<{ name?: string }>): void;
  validateEnvelope(tool: string, response: unknown): Record<string, unknown>;
  runSmoke(options: { url: string; mode: 'fixture' | 'live' }): Promise<{
    ok: boolean;
    tools: string[];
    skill: string;
    file: string;
    catalogVersion: string;
  }>;
}

async function loadSmokeModule(): Promise<SmokeModule> {
  const moduleUrl = new URL('../../scripts/smoke.mjs', import.meta.url).href;
  return (await import(moduleUrl)) as SmokeModule;
}

function catalogFixture() {
  const markdown = '# Alfa\r\n\r\nSkill de criação.';
  const reference = '{"ok":true}\n';
  return {
    markdown,
    reference,
    manifest: {
      agents: { markdown: '/AGENTS.md', sha256: digest('# Agents\n') },
      skills: [
        {
          name: 'alfa',
          description: 'Criação de casos',
          markdown: '/skills/alfa/SKILL.md',
          download: '/downloads/alfa.zip',
          markdownSha256: digest(markdown),
          zipSha256: digest('zip'),
          files: [
            {
              path: 'SKILL.md',
              url: '/skills/alfa/SKILL.md',
              sha256: digest(markdown),
              size: Buffer.byteLength(markdown),
            },
            {
              path: 'references/example.json',
              url: '/skills/alfa/references/example.json',
              sha256: digest(reference),
              size: Buffer.byteLength(reference),
            },
          ],
        },
      ],
    },
  };
}

void test('core: configuração aplica defaults e aceita overrides válidos', () => {
  const defaults = loadConfig({});
  assert.deepEqual(defaults, {
    host: '127.0.0.1',
    port: 3000,
    catalogBaseUrl: new URL('https://tdd-erp.teksystem.com.br/'),
    catalogCacheTtlMs: 300_000,
    upstreamTimeoutMs: 10_000,
    allowedOrigins: [],
    allowedHosts: ['127.0.0.1', 'localhost', '[::1]'],
  });

  const configured = loadConfig({
    HOST: '0.0.0.0',
    PORT: '65535',
    CATALOG_BASE_URL: 'http://catalog.local',
    CATALOG_ALLOW_HTTP: 'true',
    CATALOG_CACHE_TTL_SECONDS: '0',
    UPSTREAM_TIMEOUT_MS: '60000',
    ALLOWED_ORIGINS: 'https://client.example,http://127.0.0.1:3001',
  });
  assert.equal(configured.host, '0.0.0.0');
  assert.equal(configured.port, 65_535);
  assert.equal(configured.catalogBaseUrl.href, 'http://catalog.local/');
  assert.equal(configured.catalogCacheTtlMs, 0);
  assert.equal(configured.upstreamTimeoutMs, 60_000);
  assert.deepEqual(configured.allowedOrigins, ['https://client.example', 'http://127.0.0.1:3001']);
});

void test('core: configuração rejeita limites e valores ambíguos', () => {
  const invalid: Array<[string, NodeJS.ProcessEnv]> = [
    ['PORT', { PORT: '0' }],
    ['PORT', { PORT: '1.5' }],
    ['CATALOG_CACHE_TTL_SECONDS', { CATALOG_CACHE_TTL_SECONDS: '3601' }],
    ['UPSTREAM_TIMEOUT_MS', { UPSTREAM_TIMEOUT_MS: '99' }],
    ['CATALOG_ALLOW_HTTP', { CATALOG_ALLOW_HTTP: 'yes' }],
    ['ALLOWED_ORIGINS', { ALLOWED_ORIGINS: '*' }],
  ];

  for (const [name, env] of invalid) {
    assert.throws(
      () => loadConfig(env),
      (error: unknown) =>
        error instanceof Error && error.message === `Configuração inválida: ${name}`,
    );
  }
});

void test('core: configuração limita a origem do catálogo', () => {
  for (const value of [
    'http://catalog.local',
    'https://user:secret@catalog.local',
    'https://catalog.local/base',
    'https://catalog.local/?query=1',
    'https://catalog.local/#fragment',
  ]) {
    assert.throws(
      () => loadConfig({ CATALOG_BASE_URL: value }),
      (error: unknown) => {
        return (
          error instanceof Error && error.message === 'Configuração inválida: CATALOG_BASE_URL'
        );
      },
    );
  }
});

void test('config: ALLOWED_HOSTS normaliza hostnames e rejeita porta, esquema, caminho, credenciais e curinga', () => {
  assert.deepEqual(
    loadConfig({ ALLOWED_HOSTS: 'SRV.Exemplo, ,192.168.254.230,Café.Interno' }).allowedHosts,
    ['127.0.0.1', 'localhost', '[::1]', 'srv.exemplo', '192.168.254.230', 'xn--caf-dma.interno'],
  );

  for (const value of [
    '192.168.254.230:3100',
    'srv.exemplo:80',
    'http://srv.exemplo',
    'srv.exemplo/mcp',
    'user@srv.exemplo',
    '*',
    '*.exemplo',
    'srv.exemplo,*',
  ]) {
    assert.throws(
      () => loadConfig({ ALLOWED_HOSTS: value }),
      (error: unknown) =>
        error instanceof Error && error.message === 'Configuração inválida: ALLOWED_HOSTS',
      value,
    );
  }
});

void test('core: catálogo válido preserva o contrato publicado', () => {
  const fixture = catalogFixture();
  const catalog = parseCatalog(
    Buffer.from(JSON.stringify(fixture.manifest)),
    new URL('https://docs.example/'),
  );

  assert.equal(catalog.skills[0]?.name, 'alfa');
  assert.equal(catalog.skills[0]?.files.length, 2);
  assert.equal(catalog.agents.markdown, '/AGENTS.md');

  const empty = parseCatalog(
    Buffer.from(JSON.stringify({ agents: catalog.agents, skills: [] })),
    new URL('https://docs.example/'),
  );
  assert.deepEqual(empty.skills, []);
});

void test('core: catálogo rejeita conjunto ambíguo ou destino inseguro', () => {
  const base = new URL('https://docs.example/');
  const duplicate = catalogFixture().manifest;
  duplicate.skills.push(structuredClone(duplicate.skills[0]!));

  const traversal = catalogFixture().manifest;
  traversal.skills[0]!.files[1]!.path = '../secret.txt';

  const external = catalogFixture().manifest;
  external.skills[0]!.files[1]!.url = '//evil.example/secret.txt';

  const missingField = catalogFixture().manifest;
  delete (missingField.skills[0] as unknown as Record<string, unknown>).description;

  const invalidHash = catalogFixture().manifest;
  invalidHash.skills[0]!.files[0]!.sha256 = 'invalid';

  const duplicateFile = catalogFixture().manifest;
  duplicateFile.skills[0]!.files.push(structuredClone(duplicateFile.skills[0]!.files[0]!));

  const negativeSize = catalogFixture().manifest;
  negativeSize.skills[0]!.files[0]!.size = -1;

  const divergentMarkdown = catalogFixture().manifest;
  divergentMarkdown.skills[0]!.markdownSha256 = digest('other');

  const encodedTraversal = catalogFixture().manifest;
  encodedTraversal.skills[0]!.files[1]!.path = '%2e%2e/secret.txt';

  const backslash = catalogFixture().manifest;
  backslash.skills[0]!.files[1]!.path = 'references\\secret.txt';

  const query = catalogFixture().manifest;
  query.skills[0]!.files[1]!.url = '/skills/alfa/references/example.json?raw=1';

  for (const manifest of [
    duplicate,
    traversal,
    external,
    missingField,
    invalidHash,
    duplicateFile,
    negativeSize,
    divergentMarkdown,
    encodedTraversal,
    backslash,
    query,
  ]) {
    assert.throws(
      () => parseCatalog(Buffer.from(JSON.stringify(manifest)), base),
      (error: unknown) => error instanceof Error && error.message === 'Catálogo de skills inválido',
    );
  }
});

void test('core: cliente HTTP limita origem, prazo e tamanho', async (context) => {
  let redirected = 0;
  const server = createServer((request, response) => {
    switch (request.url) {
      case '/ok':
        response.end('conteúdo');
        return;
      case '/redirect':
        response.writeHead(302, { location: '/target' }).end();
        return;
      case '/target':
        redirected += 1;
        response.end('não deveria chegar');
        return;
      case '/large':
        response.end('12345');
        return;
      case '/chunk-large':
        response.writeHead(200, { 'transfer-encoding': 'chunked' });
        response.write('123');
        response.end('45');
        return;
      case '/slow':
        setTimeout(() => response.end('tarde'), 150).unref();
        return;
      case '/hanging':
        response.write('início');
        return;
      case '/not-found':
        response.writeHead(404).end('privado');
        return;
      case '/limited':
        response.writeHead(429).end('privado');
        return;
      default:
        response.writeHead(503).end('detalhe privado');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const { port } = server.address() as AddressInfo;
  const url = (path: string) => new URL(path, `http://127.0.0.1:${port}`);

  const ok = await fetchBytes(url('/ok'), { maxBytes: 64, timeoutMs: 500 });
  assert.equal(new TextDecoder().decode(ok), 'conteúdo');
  const exact = await fetchBytes(url('/large'), { maxBytes: 5, timeoutMs: 500 });
  assert.equal(new TextDecoder().decode(exact), '12345');

  const failures: Array<[string, string, boolean, number, number]> = [
    ['/redirect', 'UPSTREAM_REDIRECT', false, 64, 500],
    ['/large', 'UPSTREAM_TOO_LARGE', false, 4, 500],
    ['/chunk-large', 'UPSTREAM_TOO_LARGE', false, 4, 500],
    ['/slow', 'UPSTREAM_TIMEOUT', true, 64, 25],
    ['/hanging', 'UPSTREAM_TIMEOUT', true, 64, 25],
    ['/not-found', 'UPSTREAM_HTTP_ERROR', false, 64, 500],
    ['/limited', 'UPSTREAM_HTTP_ERROR', true, 64, 500],
    ['/failure', 'UPSTREAM_HTTP_ERROR', true, 64, 500],
  ];
  for (const [path, code, retryable, maxBytes, timeoutMs] of failures) {
    await assert.rejects(
      fetchBytes(url(path), { maxBytes, timeoutMs }),
      (error: unknown) =>
        error instanceof ServiceError && error.code === code && error.retryable === retryable,
    );
  }
  assert.equal(redirected, 0);

  const unavailableServer = createServer();
  await new Promise<void>((resolve) => unavailableServer.listen(0, '127.0.0.1', resolve));
  const unavailablePort = (unavailableServer.address() as AddressInfo).port;
  await new Promise<void>((resolve, reject) =>
    unavailableServer.close((error) => (error === undefined ? resolve() : reject(error))),
  );
  await assert.rejects(
    fetchBytes(new URL(`http://127.0.0.1:${unavailablePort}`), {
      maxBytes: 64,
      timeoutMs: 500,
    }),
    (error: unknown) => error instanceof ServiceError && error.code === 'UPSTREAM_UNAVAILABLE',
  );
});

void test('core: repositório compartilha snapshot e invalida conteúdo adulterado', async (context) => {
  const fixture = catalogFixture();
  let now = Date.parse('2026-11-25T12:00:00.000Z');
  let indexReads = 0;
  let indexFailure = false;
  let reference = fixture.reference;
  const server = createServer((request, response) => {
    if (request.url === '/skills/index.json') {
      indexReads += 1;
      if (indexFailure) response.writeHead(503).end('indisponível');
      else
        response
          .setHeader('content-type', 'application/json')
          .end(JSON.stringify(fixture.manifest));
      return;
    }
    if (request.url === '/skills/alfa/references/example.json') {
      response.end(reference);
      return;
    }
    if (request.url === '/empty') {
      response.end();
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  const repository = new CatalogRepository({
    baseUrl: new URL(`http://127.0.0.1:${port}`),
    cacheTtlMs: 100,
    timeoutMs: 500,
    now: () => now,
  });

  const snapshots = await Promise.all(Array.from({ length: 10 }, () => repository.getSnapshot()));
  assert.equal(indexReads, 1);
  assert.equal(new Set(snapshots.map((snapshot) => snapshot.catalogVersion)).size, 1);

  now += 99;
  assert.equal(await repository.getSnapshot(), snapshots[0]);
  assert.equal(indexReads, 1);

  now += 1;
  indexFailure = true;
  await assert.rejects(
    repository.getSnapshot(),
    (error: unknown) => error instanceof ServiceError && error.code === 'UPSTREAM_HTTP_ERROR',
  );
  assert.equal(indexReads, 2);
  indexFailure = false;
  const renewed = await repository.getSnapshot();
  assert.notEqual(renewed, snapshots[0]);
  assert.equal(indexReads, 3);

  const descriptor = renewed.catalog.skills[0]!.files[1]!;
  const verified = await repository.readVerified(renewed, descriptor);
  assert.equal(new TextDecoder().decode(verified), fixture.reference);

  reference = fixture.reference.replace('true', 'nope');
  await assert.rejects(
    repository.readVerified(renewed, descriptor),
    (error: unknown) => error instanceof ServiceError && error.code === 'INTEGRITY_MISMATCH',
  );
  reference = fixture.reference;
  await repository.getSnapshot();
  assert.equal(indexReads, 4);

  const current = await repository.getSnapshot();
  await assert.rejects(
    repository.readVerified(current, { ...descriptor, size: descriptor.size - 1 }),
    (error: unknown) => error instanceof ServiceError && error.code === 'INTEGRITY_MISMATCH',
  );

  const empty = await repository.readVerified(current, {
    url: '/empty',
    sha256: digest(''),
    size: 0,
  });
  assert.equal(empty.byteLength, 0);

  assert.equal(indexReads, 4);
  const noCache = new CatalogRepository({
    baseUrl: new URL(`http://127.0.0.1:${port}`),
    cacheTtlMs: 0,
    timeoutMs: 500,
    now: () => now,
  });
  await noCache.getSnapshot();
  await noCache.getSnapshot();
  assert.equal(indexReads, 6);
});

void test('core: mismatch antigo preserva snapshot mais novo sem misturar versões', async (context) => {
  const fixture = catalogFixture();
  let now = 1_000;
  let indexReads = 0;
  let reference = fixture.reference;
  const server = createServer((request, response) => {
    if (request.url === '/skills/index.json') {
      indexReads += 1;
      response.end(JSON.stringify(fixture.manifest));
      return;
    }
    if (request.url === '/skills/alfa/references/example.json') {
      response.end(reference);
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => server.close());
  const port = (server.address() as AddressInfo).port;
  const repository = new CatalogRepository({
    baseUrl: new URL(`http://127.0.0.1:${port}`),
    cacheTtlMs: 10,
    timeoutMs: 500,
    now: () => now,
  });

  const oldSnapshot = await repository.getSnapshot();
  const oldDescriptor = oldSnapshot.catalog.skills[0]!.files[1]!;
  reference = fixture.reference.replace('true', 'nope');
  fixture.manifest.skills[0]!.files[1]!.sha256 = digest(reference);
  fixture.manifest.skills[0]!.files[1]!.size = Buffer.byteLength(reference);
  now += 10;
  const newSnapshot = await repository.getSnapshot();
  assert.notEqual(newSnapshot.catalogVersion, oldSnapshot.catalogVersion);
  assert.equal(indexReads, 2);

  await assert.rejects(
    repository.readVerified(oldSnapshot, oldDescriptor),
    (error: unknown) => error instanceof ServiceError && error.code === 'INTEGRITY_MISMATCH',
  );
  assert.equal(await repository.getSnapshot(), newSnapshot);
  assert.equal(indexReads, 2);
  const newBytes = await repository.readVerified(
    newSnapshot,
    newSnapshot.catalog.skills[0]!.files[1]!,
  );
  assert.equal(new TextDecoder().decode(newBytes), reference);
});

void test('smoke: rejeita um conjunto incompleto ou inesperado de Tools', async () => {
  const smoke = await loadSmokeModule();
  assert.throws(
    () => smoke.validateToolSet([{ name: 'list_skills' }]),
    /exatamente as quatro Tools/,
  );
  assert.throws(
    () =>
      smoke.validateToolSet([
        { name: 'list_skills' },
        { name: 'get_skill' },
        { name: 'get_skill_file' },
        { name: 'unexpected' },
      ]),
    /exatamente as quatro Tools/,
  );
});

void test('smoke: rejeita erro e representações divergentes da Tool', async () => {
  const smoke = await loadSmokeModule();
  assert.throws(
    () => smoke.validateEnvelope('list_skills', { isError: true }),
    /list_skills retornou isError/,
  );
  assert.throws(
    () =>
      smoke.validateEnvelope('list_skills', {
        structuredContent: {
          ok: true,
          sourceUrl: 'https://docs.example/skills/index.json',
          catalogVersion: digest('catalog'),
          catalogFetchedAt: '2026-11-25T12:00:00.000Z',
          data: {},
        },
        content: [{ type: 'text', text: '{"ok":false}' }],
      }),
    /representações divergentes/,
  );
});

void test('core: HTTP expõe health, protege Origin e atende cliente MCP stateless', async (context) => {
  const fixture = catalogFixture();
  const agents = '# Agents\n';
  let catalogReads = 0;
  let delaySkill = false;
  let notifySkillRequest: (() => void) | undefined;
  const skillRequestStarted = new Promise<void>((resolve) => {
    notifySkillRequest = resolve;
  });
  const catalogServer = createServer((request, response) => {
    const bodies = new Map<string, string>([
      ['/skills/index.json', JSON.stringify(fixture.manifest)],
      ['/skills/alfa/SKILL.md', fixture.markdown],
      ['/skills/alfa/references/example.json', fixture.reference],
      ['/AGENTS.md', agents],
    ]);
    const body = bodies.get(request.url ?? '');
    if (body === undefined) {
      response.writeHead(404).end();
      return;
    }
    catalogReads += 1;
    if (delaySkill && request.url === '/skills/alfa/SKILL.md') {
      notifySkillRequest?.();
      setTimeout(() => response.end(body), 100).unref();
      return;
    }
    response.end(body);
  });
  await new Promise<void>((resolve) => catalogServer.listen(0, '127.0.0.1', resolve));
  context.after(() => catalogServer.close());
  const catalogPort = (catalogServer.address() as AddressInfo).port;
  const config: Config = {
    host: '127.0.0.1',
    port: 3000,
    catalogBaseUrl: new URL(`http://127.0.0.1:${catalogPort}`),
    catalogCacheTtlMs: 60_000,
    upstreamTimeoutMs: 500,
    allowedOrigins: ['https://allowed.example'],
    allowedHosts: ['127.0.0.1', 'localhost', '[::1]'],
  };
  const repository = new CatalogRepository({
    baseUrl: config.catalogBaseUrl,
    cacheTtlMs: config.catalogCacheTtlMs,
    timeoutMs: config.upstreamTimeoutMs,
  });
  const application = createHttpApplication(config, new SkillsService(repository), () => undefined);
  const baseUrl = await application.start(0);
  context.after(() => application.stop());

  const health = await fetch(new URL('/health', baseUrl));
  assert.deepEqual(await health.json(), { status: 'ok', version: '0.1.0' });
  const allowed = await fetch(new URL('/health', baseUrl), {
    headers: { origin: 'https://allowed.example' },
  });
  assert.equal(allowed.status, 200);
  const forbidden = await fetch(new URL('/health', baseUrl), {
    headers: { origin: 'https://evil.example' },
  });
  assert.equal(forbidden.status, 403);
  const nullOrigin = await fetch(new URL('/health', baseUrl), { headers: { origin: 'null' } });
  assert.equal(nullOrigin.status, 403);
  assert.equal(catalogReads, 0);

  const client = new Client({ name: 'core-integration', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL('/mcp', baseUrl));
  await client.connect(transport);
  context.after(() => client.close());
  const secondClient = new Client({ name: 'core-integration-2', version: '1.0.0' });
  const secondTransport = new StreamableHTTPClientTransport(new URL('/mcp', baseUrl));
  await secondClient.connect(secondTransport);
  context.after(() => secondClient.close());
  const tools = await client.listTools();
  assert.equal(tools.tools.length, 4);
  const [result, contextResult] = await Promise.all([
    client.callTool({ name: 'get_skill', arguments: { name: 'alfa' } }),
    secondClient.callTool({ name: 'get_project_context', arguments: {} }),
  ]);
  assert.equal(result.isError ?? false, false);
  assert.equal(contextResult.isError ?? false, false);
  const structured = result.structuredContent as { data: { content: string } };
  assert.equal(structured.data.content, fixture.markdown);
  assert.equal(transport.sessionId, undefined);
  assert.equal(secondTransport.sessionId, undefined);

  const smokeModule = await loadSmokeModule();
  const smokeResult = await smokeModule.runSmoke({
    url: new URL('/mcp', baseUrl).href,
    mode: 'fixture',
  });
  assert.equal(smokeResult.ok, true);
  assert.equal(smokeResult.skill, 'alfa');
  assert.equal(smokeResult.file, 'SKILL.md');
  assert.equal(smokeResult.tools.length, 4);
  assert.match(smokeResult.catalogVersion, /^[a-f0-9]{64}$/);

  delaySkill = true;
  const inFlight = client.callTool({ name: 'get_skill', arguments: { name: 'alfa' } });
  await skillRequestStarted;
  const stopStarted = performance.now();
  const stopping = application.stop();
  const inFlightResult = await inFlight;
  await stopping;
  assert.equal(inFlightResult.isError ?? false, false);
  assert.ok(performance.now() - stopStarted < 10_000);
  await assert.rejects(fetch(new URL('/health', baseUrl)));
});

async function startFromEnvironment(context: TestContext, env: NodeJS.ProcessEnv) {
  const config = loadConfig(env);
  const repository = new CatalogRepository({
    baseUrl: config.catalogBaseUrl,
    cacheTtlMs: config.catalogCacheTtlMs,
    timeoutMs: config.upstreamTimeoutMs,
  });
  const application = createHttpApplication(config, new SkillsService(repository), () => undefined);
  const baseUrl = await application.start(0);
  context.after(() => application.stop());
  return { application, baseUrl };
}

function healthWithHost(baseUrl: URL, host: string): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const request = httpRequest(
      { host: baseUrl.hostname, port: baseUrl.port, path: '/health', headers: { host } },
      (response) => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => {
          data += chunk;
        });
        response.on('end', () => {
          resolve({ status: response.statusCode ?? 0, body: JSON.parse(data) as unknown });
        });
      },
    );
    request.on('error', reject);
    request.end();
  });
}

const invalidHost = (hostname: string) => ({
  jsonrpc: '2.0',
  error: { code: -32000, message: `Invalid Host: ${hostname}` },
  id: null,
});

function knowledgeMetadata(path = 'estrutura/runner.md') {
  return {
    path,
    title: 'IRunner',
    description: '',
    state: '',
    navigation: { grupo: 'estrutura', extra: { url: 'opaque' } },
    hidden: false,
    headings: [] as string[],
  };
}

void test('knowledge I2: transporte conta chunks e cancela leitura externa ou callback mantendo a causa', async (context) => {
  let notifyStarted: (() => void) | undefined;
  let notifyClosed: (() => void) | undefined;
  const started = new Promise<void>((resolve) => {
    notifyStarted = resolve;
  });
  const closed = new Promise<void>((resolve) => {
    notifyClosed = resolve;
  });
  let abortedReads = 0;
  const server = createServer((request, response) => {
    if (request.url === '/cancel') {
      response.write('início');
      notifyStarted?.();
      response.on('close', () => {
        abortedReads += 1;
        notifyClosed?.();
      });
    } else if (request.url === '/callback') {
      response.write('parcial');
      response.on('close', () => {
        abortedReads += 1;
      });
    } else {
      response.writeHead(200, { 'transfer-encoding': 'chunked' });
      response.write('ab');
      setImmediate(() => response.end('cde'));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  const chunks: number[] = [];
  const bytes = await fetchBytes(new URL('/ok', base), {
    maxBytes: 5,
    timeoutMs: 500,
    onBytes: (count) => {
      chunks.push(count);
    },
  });
  assert.equal(Buffer.from(bytes).toString(), 'abcde');
  assert.equal(
    chunks.reduce((sum, count) => sum + count, 0),
    5,
  );
  const controller = new AbortController();
  const pending = fetchBytes(new URL('/cancel', base), {
    maxBytes: 100,
    timeoutMs: 5000,
    signal: controller.signal,
  });
  await started;
  controller.abort();
  await assert.rejects(
    pending,
    (error: unknown) =>
      error instanceof ServiceError && error.code === 'UPSTREAM_UNAVAILABLE' && error.retryable,
  );
  await closed;
  assert.equal(abortedReads, 1);
  const primary = new ServiceError('UPSTREAM_TOO_LARGE', 'Limite agregado', false);
  await assert.rejects(
    fetchBytes(new URL('/callback', base), {
      maxBytes: 100,
      timeoutMs: 5000,
      onBytes: () => {
        throw primary;
      },
    }),
    (error: unknown) => error === primary,
  );
  const preAborted = new AbortController();
  preAborted.abort();
  await assert.rejects(
    fetchBytes(new URL('/ok', base), { maxBytes: 100, timeoutMs: 500, signal: preAborted.signal }),
    (error: unknown) =>
      error instanceof ServiceError && error.code === 'UPSTREAM_UNAVAILABLE' && error.retryable,
  );
  assert.equal(
    Buffer.from(await fetchBytes(new URL('/ok', base), { maxBytes: 5, timeoutMs: 500 })).toString(),
    'abcde',
  );
});

void test('knowledge I1: índice e inputs validam limites, tipos e paths antes da carga', () => {
  const parse = (index: unknown) => parseKnowledgeIndex(Buffer.from(JSON.stringify(index)));
  const valid = { contentVersion: digest(''), documents: [knowledgeMetadata()] };
  assert.deepEqual(parse(valid), valid);
  assert.deepEqual(parse({ ...valid, documents: [] }).documents, []);
  const invalid = (value: unknown) =>
    assert.throws(
      () => parse(value),
      (error: unknown) =>
        error instanceof ServiceError &&
        error.code === 'KNOWLEDGE_INDEX_INVALID' &&
        error.retryable === false,
    );
  for (const path of [
    '',
    '/a.md',
    'a//b.md',
    './a.md',
    '../a.md',
    'a/../b.md',
    'a\\b.md',
    '%61.md',
    'https://other/a.md',
    '//other/a.md',
    'a.md?q',
    'a.md#x',
    'a.MD',
    'a.txt',
    'á.md',
    'a'.repeat(238) + '.md',
  ])
    invalid({ ...valid, documents: [{ ...knowledgeMetadata(), path }] });
  invalid({ ...valid, documents: [knowledgeMetadata(), knowledgeMetadata()] });
  invalid({
    ...valid,
    documents: Array.from({ length: 1001 }, (_, i) => knowledgeMetadata(`${i}.md`)),
  });
  invalid({ ...valid, contentVersion: 'A'.repeat(64) });
  for (const key of Object.keys(knowledgeMetadata())) {
    const metadata: Record<string, unknown> = knowledgeMetadata();
    delete metadata[key];
    invalid({ ...valid, documents: [metadata] });
  }
  for (const patch of [
    { title: '' },
    { title: 'x'.repeat(501) },
    { description: 'x'.repeat(4001) },
    { state: 'x'.repeat(81) },
    { navigation: { grupo: '' } },
    { navigation: { grupo: 'x'.repeat(101) } },
    { hidden: 'false' },
    { headings: Array(201).fill('x') },
    { headings: ['x'.repeat(501)] },
  ])
    invalid({ ...valid, documents: [{ ...knowledgeMetadata(), ...patch }] });
  assert.throws(() => parseKnowledgeIndex(Buffer.from('{')));
  assert.deepEqual(searchKnowledgeInputSchema.parse({ query: '  execução  ' }), {
    query: 'execução',
    limit: 10,
    offset: 0,
  });
  assert.deepEqual(getKnowledgeDocumentInputSchema.parse({ path: 'a.md' }), {
    path: 'a.md',
    offset: 0,
    maxBytes: 16384,
  });
  assert.deepEqual(getKnowledgeContextInputSchema.parse({ paths: ['a.md'] }), {
    paths: ['a.md'],
    maxBytes: 24576,
  });
  for (const query of ['', '   ', '😀', 'x'.repeat(201)])
    assert.equal(searchKnowledgeInputSchema.safeParse({ query }).success, false);
  for (const patch of [
    { limit: '1' },
    { limit: 0 },
    { limit: 51 },
    { offset: -1 },
    { offset: 1.5 },
    { offset: Number.MAX_SAFE_INTEGER + 1 },
    { extra: true },
    { group: '' },
    { state: null },
    { expectedContentVersion: 'bad' },
  ])
    assert.equal(searchKnowledgeInputSchema.safeParse({ query: 'x', ...patch }).success, false);
  for (const maxBytes of [1023, 65537, '1024', null]) {
    assert.equal(
      getKnowledgeDocumentInputSchema.safeParse({ path: 'a.md', maxBytes }).success,
      false,
    );
    assert.equal(
      getKnowledgeContextInputSchema.safeParse({ paths: ['a.md'], maxBytes }).success,
      false,
    );
  }
  for (const paths of [[], Array(11).fill('a.md'), ['../a.md']])
    assert.equal(getKnowledgeContextInputSchema.safeParse({ paths }).success, false);
});

void test('host: sem ALLOWED_HOSTS só o loopback é aceito', async (context) => {
  const { baseUrl } = await startFromEnvironment(context, {});

  for (const [host, hostname] of [
    ['192.168.254.230:3100', '192.168.254.230'],
    ['outro.exemplo', 'outro.exemplo'],
  ] as const) {
    const response = await healthWithHost(baseUrl, host);
    assert.equal(response.status, 403, host);
    assert.deepEqual(response.body, invalidHost(hostname), host);
  }
  for (const host of ['127.0.0.1:3000', 'localhost', '[::1]:3000']) {
    assert.equal((await healthWithHost(baseUrl, host)).status, 200, host);
  }
});

void test('host: hostname de ALLOWED_HOSTS é aceito em qualquer porta', async (context) => {
  const { baseUrl } = await startFromEnvironment(context, { ALLOWED_HOSTS: '192.168.254.230' });

  for (const host of ['192.168.254.230:3100', '192.168.254.230:9999']) {
    const response = await healthWithHost(baseUrl, host);
    assert.equal(response.status, 200, host);
    assert.equal((response.body as { status: string }).status, 'ok', host);
  }
});

void test('host: loopback continua aceito com ALLOWED_HOSTS definida', async (context) => {
  const { baseUrl } = await startFromEnvironment(context, { ALLOWED_HOSTS: '192.168.254.230' });

  for (const host of ['127.0.0.1:3000', 'localhost', '[::1]:3000']) {
    const response = await healthWithHost(baseUrl, host);
    assert.equal(response.status, 200, host);
    assert.equal((response.body as { status: string }).status, 'ok', host);
  }
});

void test('host: hostname fora de ALLOWED_HOSTS recebe 403', async (context) => {
  const { baseUrl } = await startFromEnvironment(context, { ALLOWED_HOSTS: '192.168.254.230' });

  for (const [host, hostname] of [
    ['outro.exemplo:3100', 'outro.exemplo'],
    ['192.168.254.231', '192.168.254.231'],
  ] as const) {
    const response = await healthWithHost(baseUrl, host);
    assert.equal(response.status, 403, host);
    assert.deepEqual(response.body, invalidHost(hostname), host);
  }
});

void test('host: sem HOST o servidor escuta só em 127.0.0.1', async (context) => {
  const { application } = await startFromEnvironment(context, {});

  assert.equal((application.server.address() as AddressInfo).address, '127.0.0.1');
});
