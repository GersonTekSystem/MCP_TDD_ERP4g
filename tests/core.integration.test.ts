import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { parseCatalog } from '../src/catalog/schema.js';
import { loadConfig } from '../src/config.js';

const digest = (value: string | Uint8Array): string =>
  createHash('sha256').update(value).digest('hex');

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
