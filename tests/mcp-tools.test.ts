import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { Client, InMemoryTransport } from '@modelcontextprotocol/client';

import type { CatalogSnapshot, ContentDescriptor } from '../src/catalog/repository.js';
import type { Catalog } from '../src/catalog/schema.js';
import { createMcpServer, type ToolLog, type ToolLogger } from '../src/mcp/server.js';
import { SkillsService } from '../src/skills/service.js';

const sha256 = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
const contents = new Map<string, Uint8Array>([
  ['/skills/alfa/SKILL.md', Buffer.from('# Alfa\r\n')],
  ['/skills/alfa/references/example.json', Buffer.from('{"ok":true}\n')],
  ['/skills/alfa/references/invalid.txt', Uint8Array.from([0xff])],
  ['/skills/alfa/assets/sample.bin', Uint8Array.from([0x00, 0xff, 0x01])],
  ['/AGENTS.md', Buffer.from('# Agents\n')],
]);

const catalog: Catalog = {
  agents: { markdown: '/AGENTS.md', sha256: sha256(contents.get('/AGENTS.md')!) },
  skills: [
    {
      name: 'beta',
      description: 'Diagnóstico de execução',
      markdown: '/skills/beta/SKILL.md',
      download: '/downloads/beta.zip',
      markdownSha256: sha256('beta'),
      zipSha256: sha256('beta-zip'),
      files: [
        {
          path: 'SKILL.md',
          url: '/skills/beta/SKILL.md',
          sha256: sha256('beta'),
          size: 4,
        },
      ],
    },
    {
      name: 'alfa',
      description: 'Criação de casos',
      markdown: '/skills/alfa/SKILL.md',
      download: '/downloads/alfa.zip',
      markdownSha256: sha256(contents.get('/skills/alfa/SKILL.md')!),
      zipSha256: sha256('alfa-zip'),
      files: [
        {
          path: 'SKILL.md',
          url: '/skills/alfa/SKILL.md',
          sha256: sha256(contents.get('/skills/alfa/SKILL.md')!),
          size: contents.get('/skills/alfa/SKILL.md')!.byteLength,
        },
        {
          path: 'references/example.json',
          url: '/skills/alfa/references/example.json',
          sha256: sha256(contents.get('/skills/alfa/references/example.json')!),
          size: contents.get('/skills/alfa/references/example.json')!.byteLength,
        },
        {
          path: 'references/invalid.txt',
          url: '/skills/alfa/references/invalid.txt',
          sha256: sha256(contents.get('/skills/alfa/references/invalid.txt')!),
          size: contents.get('/skills/alfa/references/invalid.txt')!.byteLength,
        },
        {
          path: 'assets/sample.bin',
          url: '/skills/alfa/assets/sample.bin',
          sha256: sha256(contents.get('/skills/alfa/assets/sample.bin')!),
          size: contents.get('/skills/alfa/assets/sample.bin')!.byteLength,
        },
      ],
    },
  ],
};

const snapshot: CatalogSnapshot = {
  catalog,
  catalogVersion: sha256('catalog'),
  fetchedAt: '2026-11-25T12:00:00.000Z',
  expiresAt: Number.MAX_SAFE_INTEGER,
};

let readCount = 0;
let snapshotReads = 0;
const repository = {
  indexUrl: new URL('https://docs.example/skills/index.json'),
  getSnapshot() {
    snapshotReads += 1;
    return Promise.resolve(snapshot);
  },
  readVerified(_snapshot: CatalogSnapshot, descriptor: ContentDescriptor) {
    readCount += 1;
    const value = contents.get(descriptor.url);
    if (value === undefined) throw new Error('fixture ausente');
    return Promise.resolve(value);
  },
  resolve(path: string) {
    return new URL(path, 'https://docs.example/');
  },
};
const service = new SkillsService(repository);

async function withClient<T>(
  callback: (client: Client) => Promise<T>,
  logger: ToolLogger = () => undefined,
): Promise<T> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer(service, logger);
  const client = new Client({ name: 'mcp-tools-test', version: '1.0.0' });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    return await callback(client);
  } finally {
    await client.close();
    await server.close();
  }
}

async function callTool(
  client: Client,
  name: string,
  args: Record<string, unknown>,
  isError = false,
) {
  const response = await client.callTool({ name, arguments: args });
  assert.equal(response.isError ?? false, isError);
  const block = response.content[0];
  assert.equal(block?.type, 'text');
  const envelope = JSON.parse((block as { type: 'text'; text: string }).text) as Record<
    string,
    unknown
  >;
  assert.deepEqual(response.structuredContent, envelope);
  return envelope;
}

void test('tool list_skills: filtra, ordena e pagina', async () => {
  await withClient(async (client) => {
    const listed = await client.listTools();
    assert.deepEqual(listed.tools.map((tool) => tool.name).sort(), [
      'get_project_context',
      'get_skill',
      'get_skill_file',
      'list_skills',
    ]);
    assert.ok(listed.tools.every((tool) => tool.inputSchema.type === 'object'));
    assert.ok(listed.tools.every((tool) => tool.outputSchema?.type !== undefined));

    const result = await callTool(client, 'list_skills', { query: 'ção', limit: 1, offset: 0 });
    assert.equal(result.sourceUrl, 'https://docs.example/skills/index.json');
    assert.deepEqual(result.data, {
      skills: [{ name: 'alfa', description: 'Criação de casos' }],
      total: 2,
      limit: 1,
      offset: 0,
      nextOffset: 1,
    });

    const complete = await callTool(client, 'list_skills', {});
    assert.deepEqual(
      (complete.data as { skills: Array<{ name: string }> }).skills.map(({ name }) => name),
      ['alfa', 'beta'],
    );
    const filtered = await callTool(client, 'list_skills', {
      query: 'DIAGNÓSTICO',
      limit: 50,
      offset: 0,
    });
    assert.deepEqual(filtered.data, {
      skills: [{ name: 'beta', description: 'Diagnóstico de execução' }],
      total: 1,
      limit: 50,
      offset: 0,
      nextOffset: null,
    });
    const page = await callTool(client, 'list_skills', { query: '   ', limit: 1, offset: 1 });
    assert.deepEqual(page.data, {
      skills: [{ name: 'beta', description: 'Diagnóstico de execução' }],
      total: 2,
      limit: 1,
      offset: 1,
      nextOffset: null,
    });

    const beforeInvalid = snapshotReads;
    for (const argumentsValue of [
      { limit: 0 },
      { offset: -1 },
      { query: 'x'.repeat(201) },
      { unexpected: true },
    ]) {
      const invalid = await client.callTool({ name: 'list_skills', arguments: argumentsValue });
      assert.equal(invalid.isError, true);
    }
    assert.equal(snapshotReads, beforeInvalid);
  });
});

void test('tool get_skill: entrega instrução integral e manifesto de apoio', async () => {
  await withClient(async (client) => {
    const result = await callTool(client, 'get_skill', { name: 'alfa' });
    const data = result.data as Record<string, unknown>;
    assert.equal(data.content, '# Alfa\r\n');
    assert.equal((data.files as Array<{ path: string }>)[1]?.path, 'references/example.json');
    assert.deepEqual(data.download, {
      url: 'https://docs.example/downloads/alfa.zip',
      sha256: catalog.skills[1]!.zipSha256,
      verified: false,
    });

    const beforeMissing = readCount;
    const missing = await callTool(client, 'get_skill', { name: 'missing' }, true);
    assert.equal((missing.error as { code: string }).code, 'SKILL_NOT_FOUND');
    assert.equal(readCount, beforeMissing);

    const beforeInvalid = snapshotReads;
    const invalid = await client.callTool({
      name: 'get_skill',
      arguments: { name: '../alfa' },
    });
    assert.equal(invalid.isError, true);
    assert.equal(snapshotReads, beforeInvalid);
  });
});

void test('tool get_skill_file: valida e devolve somente o apoio solicitado', async () => {
  const logs: ToolLog[] = [];
  await withClient(
    async (client) => {
      const result = await callTool(client, 'get_skill_file', {
        name: 'alfa',
        path: 'references/example.json',
      });
      const data = result.data as Record<string, unknown>;
      assert.equal(data.kind, 'text');
      assert.equal(data.content, '{"ok":true}\n');
      assert.equal(data.mimeType, 'application/json');

      const binary = await callTool(client, 'get_skill_file', {
        name: 'alfa',
        path: 'assets/sample.bin',
      });
      assert.deepEqual(binary.data, {
        name: 'alfa',
        path: 'assets/sample.bin',
        sha256: sha256(contents.get('/skills/alfa/assets/sample.bin')!),
        size: 3,
        verified: true,
        kind: 'binary',
        downloadUrl: 'https://docs.example/skills/alfa/assets/sample.bin',
      });

      const invalidUtf8 = await callTool(
        client,
        'get_skill_file',
        { name: 'alfa', path: 'references/invalid.txt' },
        true,
      );
      assert.equal((invalidUtf8.error as { code: string }).code, 'CONTENT_ENCODING_INVALID');

      const beforeMissing = readCount;
      const failure = await callTool(
        client,
        'get_skill_file',
        { name: 'alfa', path: 'unknown.txt' },
        true,
      );
      assert.deepEqual(failure, {
        ok: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: 'Arquivo da skill não encontrado',
          retryable: false,
        },
      });
      assert.equal(readCount, beforeMissing);

      const invalidPath = await client.callTool({
        name: 'get_skill_file',
        arguments: { name: 'alfa', path: '../secret.txt' },
      });
      assert.equal(invalidPath.isError, true);
      assert.equal(readCount, beforeMissing);
    },
    (entry) => logs.push(entry),
  );

  assert.deepEqual(
    logs.map(({ outcome }) => outcome),
    ['ok', 'ok', 'CONTENT_ENCODING_INVALID', 'FILE_NOT_FOUND'],
  );
  assert.ok(logs.every(({ timestamp }) => !Number.isNaN(Date.parse(timestamp))));
  assert.ok(logs.every(({ durationMs }) => durationMs >= 0));
  assert.doesNotMatch(JSON.stringify(logs), /\{"ok":true\}|secret\.txt|# Alfa/);
});

void test('tool get_project_context: entrega AGENTS.md com hash e proveniência', async () => {
  await withClient(async (client) => {
    const result = await callTool(client, 'get_project_context', {});
    const data = result.data as Record<string, unknown>;
    assert.equal(data.content, '# Agents\n');
    assert.equal(data.sha256, catalog.agents.sha256);
    assert.equal(result.catalogVersion, snapshot.catalogVersion);
  });
});
