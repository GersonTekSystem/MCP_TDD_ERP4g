import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadConfig } from '../src/config.js';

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
