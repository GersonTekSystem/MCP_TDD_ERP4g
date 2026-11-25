import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { Client, InMemoryTransport } from '@modelcontextprotocol/client';

import type { CatalogSnapshot, ContentDescriptor } from '../src/catalog/repository.js';
import type { Catalog } from '../src/catalog/schema.js';
import { createMcpServer } from '../src/mcp/server.js';
import { SkillsService } from '../src/skills/service.js';

const sha256 = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
const contents = new Map<string, Uint8Array>([
  ['/skills/alfa/SKILL.md', Buffer.from('# Alfa\r\n')],
  ['/skills/alfa/references/example.json', Buffer.from('{"ok":true}\n')],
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

const repository = {
  indexUrl: new URL('https://docs.example/skills/index.json'),
  getSnapshot() {
    return Promise.resolve(snapshot);
  },
  readVerified(_snapshot: CatalogSnapshot, descriptor: ContentDescriptor) {
    const value = contents.get(descriptor.url);
    if (value === undefined) throw new Error('fixture ausente');
    return Promise.resolve(value);
  },
  resolve(path: string) {
    return new URL(path, 'https://docs.example/');
  },
};
const service = new SkillsService(repository);

async function withClient<T>(callback: (client: Client) => Promise<T>): Promise<T> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer(service, () => undefined);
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
  });
});

void test('tool get_skill_file: valida e devolve somente o apoio solicitado', async () => {
  await withClient(async (client) => {
    const result = await callTool(client, 'get_skill_file', {
      name: 'alfa',
      path: 'references/example.json',
    });
    const data = result.data as Record<string, unknown>;
    assert.equal(data.kind, 'text');
    assert.equal(data.content, '{"ok":true}\n');
    assert.equal(data.mimeType, 'application/json');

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
  });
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
