import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

import { fetchBytes } from '../src/catalog/fetch.js';
import { CatalogRepository } from '../src/catalog/repository.js';
import { parseCatalog } from '../src/catalog/schema.js';
import { type Config, loadConfig } from '../src/config.js';
import { ServiceError } from '../src/errors.js';
import { createHttpApplication } from '../src/http/app.js';
import { SkillsService } from '../src/skills/service.js';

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

void test('core: catálogo válido preserva o contrato publicado', () => {
  const fixture = catalogFixture();
  const catalog = parseCatalog(
    Buffer.from(JSON.stringify(fixture.manifest)),
    new URL('https://docs.example/'),
  );

  assert.equal(catalog.skills[0]?.name, 'alfa');
  assert.equal(catalog.skills[0]?.files.length, 2);
  assert.equal(catalog.agents.markdown, '/AGENTS.md');
});

void test('core: catálogo rejeita conjunto ambíguo ou destino inseguro', () => {
  const base = new URL('https://docs.example/');
  const duplicate = catalogFixture().manifest;
  duplicate.skills.push(structuredClone(duplicate.skills[0]!));

  const traversal = catalogFixture().manifest;
  traversal.skills[0]!.files[1]!.path = '../secret.txt';

  const external = catalogFixture().manifest;
  external.skills[0]!.files[1]!.url = '//evil.example/secret.txt';

  for (const manifest of [duplicate, traversal, external]) {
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
      case '/slow':
        setTimeout(() => response.end('tarde'), 150).unref();
        return;
      default:
        response.writeHead(503).end('detalhe privado');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  const url = (path: string) => new URL(path, `http://127.0.0.1:${port}`);

  const ok = await fetchBytes(url('/ok'), { maxBytes: 64, timeoutMs: 500 });
  assert.equal(new TextDecoder().decode(ok), 'conteúdo');

  const failures: Array<[string, string, number, number]> = [
    ['/redirect', 'UPSTREAM_REDIRECT', 64, 500],
    ['/large', 'UPSTREAM_TOO_LARGE', 4, 500],
    ['/slow', 'UPSTREAM_TIMEOUT', 64, 25],
    ['/failure', 'UPSTREAM_HTTP_ERROR', 64, 500],
  ];
  for (const [path, code, maxBytes, timeoutMs] of failures) {
    await assert.rejects(
      fetchBytes(url(path), { maxBytes, timeoutMs }),
      (error: unknown) => error instanceof ServiceError && error.code === code,
    );
  }
  assert.equal(redirected, 0);
});

void test('core: repositório compartilha snapshot e invalida conteúdo adulterado', async (context) => {
  const fixture = catalogFixture();
  let indexReads = 0;
  let reference = fixture.reference;
  const server = createServer((request, response) => {
    if (request.url === '/skills/index.json') {
      indexReads += 1;
      response.setHeader('content-type', 'application/json').end(JSON.stringify(fixture.manifest));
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
  const { port } = server.address() as AddressInfo;
  const repository = new CatalogRepository({
    baseUrl: new URL(`http://127.0.0.1:${port}`),
    cacheTtlMs: 60_000,
    timeoutMs: 500,
  });

  const snapshots = await Promise.all(Array.from({ length: 10 }, () => repository.getSnapshot()));
  assert.equal(indexReads, 1);
  assert.equal(new Set(snapshots.map((snapshot) => snapshot.catalogVersion)).size, 1);

  const descriptor = snapshots[0]!.catalog.skills[0]!.files[1]!;
  const verified = await repository.readVerified(snapshots[0]!, descriptor);
  assert.equal(new TextDecoder().decode(verified), fixture.reference);

  reference = 'adulterado';
  await assert.rejects(
    repository.readVerified(snapshots[0]!, descriptor),
    (error: unknown) => error instanceof ServiceError && error.code === 'INTEGRITY_MISMATCH',
  );
  await repository.getSnapshot();
  assert.equal(indexReads, 2);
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
  const catalogServer = createServer((request, response) => {
    const bodies = new Map<string, string>([
      ['/skills/index.json', JSON.stringify(fixture.manifest)],
      ['/skills/alfa/SKILL.md', fixture.markdown],
      ['/skills/alfa/references/example.json', fixture.reference],
      ['/AGENTS.md', agents],
    ]);
    const body = bodies.get(request.url ?? '');
    if (body === undefined) response.writeHead(404).end();
    else response.end(body);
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
  const forbidden = await fetch(new URL('/health', baseUrl), {
    headers: { origin: 'https://evil.example' },
  });
  assert.equal(forbidden.status, 403);

  const client = new Client({ name: 'core-integration', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL('/mcp', baseUrl));
  await client.connect(transport);
  context.after(() => client.close());
  const tools = await client.listTools();
  assert.equal(tools.tools.length, 4);
  const result = await client.callTool({ name: 'get_skill', arguments: { name: 'alfa' } });
  assert.equal(result.isError ?? false, false);
  const structured = result.structuredContent as { data: { content: string } };
  assert.equal(structured.data.content, fixture.markdown);
  assert.equal(transport.sessionId, undefined);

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
});
