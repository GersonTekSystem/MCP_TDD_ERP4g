import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { Client, InMemoryTransport } from '@modelcontextprotocol/client';

import type { CatalogSnapshot, ContentDescriptor } from '../src/catalog/repository.js';
import type { Catalog } from '../src/catalog/schema.js';
import { createMcpServer, type ToolLog, type ToolLogger } from '../src/mcp/server.js';
import { SkillsService } from '../src/skills/service.js';
import { KnowledgeService } from '../src/knowledge/service.js';
import type { KnowledgeDocument, KnowledgeSnapshot } from '../src/knowledge/schema.js';
import { ServiceError } from '../src/errors.js';
import { commandCatalog, commandData } from '../src/mcp/command-catalog.js';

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

function documentFixture(
  path: string,
  content: string,
  patch: Partial<KnowledgeDocument> = {},
): KnowledgeDocument {
  return {
    path,
    title: path,
    description: '',
    state: 'em-uso',
    group: path.split('/')[0]!,
    headings: [],
    hidden: false,
    content,
    contentBytes: Buffer.byteLength(content),
    sha256: sha256(content),
    sourceUrl: `https://docs.example/knowledge/markdown/${path}`,
    ...patch,
  };
}

const knowledgeDocuments = [
  documentFixture('estrutura/runner.md', '# IRunner\nO lote usa capturas e execução.\n', {
    title: 'IRunner arquitetura',
    description: 'Fluxo de execução',
    headings: ['Lote', 'Capturas'],
  }),
  documentFixture('units/asserts.md', '# Asserts\nA execução compara resultados.\n', {
    title: 'Asserts',
    description: 'Capturas e validação',
    headings: ['Contrato'],
  }),
  documentFixture('guias/oculto.md', '# Oculto\nexecução\n', {
    title: 'Execução secreta',
    description: 'Interno',
    headings: ['Interno'],
    hidden: true,
  }),
];

function knowledgeServiceFixture(documents: readonly KnowledgeDocument[] = knowledgeDocuments) {
  let reads = 0;
  const snapshot: KnowledgeSnapshot = {
    contentVersion: sha256(
      documents.map((document) => `${document.path}\n${document.content}`).join('\n'),
    ),
    fetchedAt: '2026-11-26T12:00:00.000Z',
    expiresAt: Number.MAX_SAFE_INTEGER,
    documents,
  };
  const reader = {
    indexUrl: new URL('https://docs.example/knowledge/index.json'),
    getSnapshot() {
      reads += 1;
      return Promise.resolve(snapshot);
    },
  };
  return { service: new KnowledgeService(reader), snapshot, reads: () => reads };
}

void test('knowledge U1: busca lexical tem scores literais, filtros, paginação e excerpt Unicode', async () => {
  const { service, snapshot } = knowledgeServiceFixture();
  assert.equal(
    snapshot.contentVersion,
    '1b868f5f43d39348634afc0194c00dec9d85085e12ee00e8cce546f624fe7749',
  );
  const execution = await service.searchKnowledge({ query: 'EXECUÇÃO' });
  assert.deepEqual(execution, {
    ok: true,
    sourceUrl: 'https://docs.example/knowledge/index.json',
    contentVersion: '1b868f5f43d39348634afc0194c00dec9d85085e12ee00e8cce546f624fe7749',
    knowledgeFetchedAt: '2026-11-26T12:00:00.000Z',
    integrity: 'corpus-sha256',
    data: {
      results: [
        {
          path: 'estrutura/runner.md',
          title: 'IRunner arquitetura',
          description: 'Fluxo de execução',
          group: 'estrutura',
          state: 'em-uso',
          headings: ['Lote', 'Capturas'],
          sourceUrl: 'https://docs.example/knowledge/markdown/estrutura/runner.md',
          score: 3,
          excerpt: 'O lote usa capturas e execução.',
        },
        {
          path: 'units/asserts.md',
          title: 'Asserts',
          description: 'Capturas e validação',
          group: 'units',
          state: 'em-uso',
          headings: ['Contrato'],
          sourceUrl: 'https://docs.example/knowledge/markdown/units/asserts.md',
          score: 1,
          excerpt: 'A execução compara resultados.',
        },
      ],
      total: 2,
      limit: 10,
      offset: 0,
      nextOffset: null,
    },
  });
  for (const [query, scores] of [
    ['capturas execução', [7, 3]],
    ['IRunner', [6]],
    ['runner', [1]],
    ['execucao execucao', [3, 1]],
  ] as const)
    assert.deepEqual(
      (await service.searchKnowledge({ query })).data.results.map((entry) => entry.score),
      scores,
    );
  const body = await service.searchKnowledge({ query: 'resultados' });
  assert.deepEqual(
    body.data.results.map(({ path, score, excerpt }) => ({ path, score, excerpt })),
    [{ path: 'units/asserts.md', score: 1, excerpt: 'A execução compara resultados.' }],
  );
  assert.deepEqual((await service.searchKnowledge({ query: 'capturas inexistente' })).data, {
    results: [],
    total: 0,
    limit: 10,
    offset: 0,
    nextOffset: null,
  });
  for (const filters of [{ group: 'units' }, { state: 'em-uso', group: 'units' }])
    assert.deepEqual(
      (await service.searchKnowledge({ query: 'execução', ...filters })).data.results.map(
        ({ path }) => path,
      ),
      ['units/asserts.md'],
    );
  for (const filters of [{ group: 'Units' }, { state: 'EM-USO' }])
    assert.equal((await service.searchKnowledge({ query: 'execução', ...filters })).data.total, 0);
  for (const [offset, paths, nextOffset] of [
    [0, ['estrutura/runner.md'], 1],
    [1, ['units/asserts.md'], null],
    [2, [], null],
  ] as const) {
    const page = (await service.searchKnowledge({ query: 'execução', limit: 1, offset })).data;
    assert.deepEqual(
      page.results.map(({ path }) => path),
      paths,
    );
    assert.equal(page.total, 2);
    assert.equal(page.limit, 1);
    assert.equal(page.offset, offset);
    assert.equal(page.nextOffset, nextOffset);
  }
  const longLine = '😀'.repeat(201) + ' needle';
  const special = knowledgeServiceFixture([
    documentFixture('estrutura/b.md', longLine, { title: 'needle' }),
    documentFixture('estrutura/a.md', '', { title: 'needle' }),
    documentFixture('estrutura/c.md', '  \nFallback😀\n', { title: 'unique' }),
  ]).service;
  const tied = await special.searchKnowledge({ query: 'needle' });
  assert.deepEqual(
    tied.data.results.map(({ path }) => path),
    ['estrutura/b.md', 'estrutura/a.md'],
  );
  assert.equal(tied.data.results[0]?.excerpt, '😀'.repeat(200));
  assert.equal(tied.data.results[1]?.excerpt, '');
  const equalScores = knowledgeServiceFixture([
    documentFixture('estrutura/b.md', 'needle'),
    documentFixture('estrutura/a.md', 'needle'),
  ]).service;
  assert.deepEqual(
    (await equalScores.searchKnowledge({ query: 'needle' })).data.results.map(({ path }) => path),
    ['estrutura/a.md', 'estrutura/b.md'],
  );
  assert.equal(
    (await special.searchKnowledge({ query: 'unique' })).data.results[0]?.excerpt,
    'Fallback😀',
  );
  assert.deepEqual(
    (await knowledgeServiceFixture([]).service.searchKnowledge({ query: 'x' })).data.results,
    [],
  );
  await assert.rejects(
    service.searchKnowledge({ query: 'execução', expectedContentVersion: sha256('other') }),
    (error: unknown) =>
      error instanceof ServiceError &&
      error.code === 'KNOWLEDGE_VERSION_MISMATCH' &&
      error.retryable,
  );
});

async function withClient<T>(
  callback: (client: Client) => Promise<T>,
  logger: ToolLogger = () => undefined,
  knowledge: KnowledgeService = knowledgeServiceFixture().service,
): Promise<T> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer(service, knowledge, logger);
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

void test('knowledge U2: páginas Unicode preservam bytes, offset, hash e proveniência do documento inteiro', async () => {
  const content = 'a'.repeat(1023) + '😀fim';
  const fixture = knowledgeServiceFixture([
    documentFixture('a.md', content),
    documentFixture('empty.md', ''),
    documentFixture('hidden.md', 'secret', { hidden: true }),
  ]);
  const service = fixture.service;
  const first = await service.getDocument({
    path: 'a.md',
    maxBytes: 1024,
    expectedContentVersion: fixture.snapshot.contentVersion,
  });
  assert.deepEqual(first, {
    ok: true,
    sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
    contentVersion: fixture.snapshot.contentVersion,
    knowledgeFetchedAt: '2026-11-26T12:00:00.000Z',
    integrity: 'corpus-sha256',
    data: {
      path: 'a.md',
      title: 'a.md',
      sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
      content: 'a'.repeat(1023),
      sha256: sha256(content),
      totalBytes: 1030,
      returnedBytes: 1023,
      offset: 0,
      nextOffset: 1023,
      truncated: true,
    },
  });
  const second = await service.getDocument({ path: 'a.md', offset: 1023, maxBytes: 1024 });
  assert.deepEqual(second.data, {
    path: 'a.md',
    title: 'a.md',
    sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
    content: '😀fim',
    sha256: sha256(content),
    totalBytes: 1030,
    returnedBytes: 7,
    offset: 1023,
    nextOffset: null,
    truncated: false,
  });
  assert.equal(first.data.content + second.data.content, content);
  assert.equal((await service.getDocument({ path: 'a.md', offset: 1024 })).data.content, 'fim');
  for (const offset of [1027, 9999])
    assert.deepEqual((await service.getDocument({ path: 'a.md', offset })).data, {
      path: 'a.md',
      title: 'a.md',
      sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
      content: '',
      sha256: sha256(content),
      totalBytes: 1030,
      returnedBytes: 0,
      offset,
      nextOffset: null,
      truncated: false,
    });
  assert.deepEqual((await service.getDocument({ path: 'empty.md' })).data, {
    path: 'empty.md',
    title: 'empty.md',
    sourceUrl: 'https://docs.example/knowledge/markdown/empty.md',
    content: '',
    sha256: sha256(''),
    totalBytes: 0,
    returnedBytes: 0,
    offset: 0,
    nextOffset: null,
    truncated: false,
  });
  for (const path of ['missing.md', 'hidden.md'])
    await assert.rejects(
      service.getDocument({ path }),
      (error: unknown) =>
        error instanceof ServiceError &&
        error.code === 'DOCUMENT_NOT_FOUND' &&
        error.message === 'Documento não encontrado' &&
        !error.retryable,
    );
  await assert.rejects(
    service.getDocument({ path: 'missing.md', expectedContentVersion: sha256('old') }),
    (error: unknown) =>
      error instanceof ServiceError &&
      error.code === 'KNOWLEDGE_VERSION_MISMATCH' &&
      error.retryable,
  );
});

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

void test('knowledge U3: contexto deduplica em ordem, compõe prefixos/omitidos/vazios e falha atomicamente', async () => {
  const content = 'a'.repeat(1023) + '😀fim';
  const a = documentFixture('a.md', content);
  const b = documentFixture('b.md', 'é');
  const empty = documentFixture('empty.md', '');
  const hidden = documentFixture('hidden.md', 'secret', { hidden: true });
  const fixture = knowledgeServiceFixture([a, b, empty, hidden]);
  const pageA = {
    path: 'a.md',
    title: 'a.md',
    sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
    content: 'a'.repeat(1023),
    sha256: sha256(content),
    totalBytes: 1030,
    returnedBytes: 1023,
    nextOffset: 1023,
    truncated: true,
  };
  const omitted = await fixture.service.getContext({
    paths: ['a.md', 'a.md', 'b.md'],
    maxBytes: 1024,
  });
  assert.deepEqual(omitted, {
    ok: true,
    sourceUrl: 'https://docs.example/knowledge/index.json',
    contentVersion: fixture.snapshot.contentVersion,
    knowledgeFetchedAt: '2026-11-26T12:00:00.000Z',
    integrity: 'corpus-sha256',
    data: {
      documents: [pageA],
      omittedPaths: ['b.md'],
      maxBytes: 1024,
      usedBytes: 1023,
      truncated: true,
    },
  });
  const ascii = knowledgeServiceFixture([a, documentFixture('b.md', 'b'), empty]);
  const included = await ascii.service.getContext({
    paths: ['a.md', 'b.md', 'empty.md', 'a.md'],
    maxBytes: 1024,
  });
  assert.deepEqual(included.data, {
    documents: [
      pageA,
      {
        path: 'b.md',
        title: 'b.md',
        sourceUrl: 'https://docs.example/knowledge/markdown/b.md',
        content: 'b',
        sha256: sha256('b'),
        totalBytes: 1,
        returnedBytes: 1,
        nextOffset: null,
        truncated: false,
      },
      {
        path: 'empty.md',
        title: 'empty.md',
        sourceUrl: 'https://docs.example/knowledge/markdown/empty.md',
        content: '',
        sha256: sha256(''),
        totalBytes: 0,
        returnedBytes: 0,
        nextOffset: null,
        truncated: false,
      },
    ],
    omittedPaths: [],
    maxBytes: 1024,
    usedBytes: 1024,
    truncated: true,
  });
  const full = await fixture.service.getContext({ paths: ['b.md', 'a.md', 'b.md', 'empty.md'] });
  assert.deepEqual(
    full.data.documents.map(({ path }) => path),
    ['b.md', 'a.md', 'empty.md'],
  );
  assert.deepEqual(
    full.data.documents.map(({ content }) => content),
    ['é', content, ''],
  );
  assert.equal(full.data.usedBytes, 1032);
  assert.equal(full.data.maxBytes, 24576);
  assert.equal(full.data.truncated, false);
  assert.deepEqual(full.data.omittedPaths, []);
  assert.equal(
    full.data.documents.every((document) => !document.truncated && document.nextOffset === null),
    true,
  );
  const exhausted = knowledgeServiceFixture([
    documentFixture('large.md', 'x'.repeat(1024)),
    b,
    documentFixture('c.md', 'c'),
    empty,
  ]);
  const zero = await exhausted.service.getContext({
    paths: ['large.md', 'b.md', 'c.md', 'empty.md'],
    maxBytes: 1024,
  });
  assert.deepEqual(
    zero.data.documents.map(({ path }) => path),
    ['large.md', 'empty.md'],
  );
  assert.deepEqual(zero.data.omittedPaths, ['b.md', 'c.md']);
  assert.equal(zero.data.usedBytes, 1024);
  assert.equal(zero.data.truncated, true);
  for (const path of ['missing.md', 'hidden.md'])
    await assert.rejects(
      fixture.service.getContext({ paths: ['a.md', path], maxBytes: 1024 }),
      (error: unknown) =>
        error instanceof ServiceError && error.code === 'DOCUMENT_NOT_FOUND' && !error.retryable,
    );
  await assert.rejects(
    fixture.service.getContext({ paths: ['missing.md'], expectedContentVersion: sha256('old') }),
    (error: unknown) =>
      error instanceof ServiceError &&
      error.code === 'KNOWLEDGE_VERSION_MISMATCH' &&
      error.retryable,
  );
  assert.equal(fixture.reads(), 5);
});

void test('tool list_skills: filtra, ordena e pagina', async () => {
  await withClient(async (client) => {
    const listed = await client.listTools();
    assert.deepEqual(listed.tools.map((tool) => tool.name).sort(), [
      'get_knowledge_context',
      'get_knowledge_document',
      'get_project_context',
      'get_skill',
      'get_skill_file',
      'list_skills',
      'search_knowledge',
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

function assertKnowledgeEnvelope(
  envelope: Record<string, unknown>,
  version: string,
  sourceUrl: string,
) {
  assert.equal(envelope.ok, true);
  assert.equal(envelope.sourceUrl, sourceUrl);
  assert.equal(envelope.contentVersion, version);
  assert.equal(envelope.knowledgeFetchedAt, '2026-11-26T12:00:00.000Z');
  assert.equal(envelope.integrity, 'corpus-sha256');
  assert.equal('catalogVersion' in envelope || 'catalogFetchedAt' in envelope, false);
  assert.deepEqual(Object.keys(envelope).sort(), [
    'contentVersion',
    'data',
    'integrity',
    'knowledgeFetchedAt',
    'ok',
    'sourceUrl',
  ]);
}

void test('tool search_knowledge: SDK expõe busca, versão e erro sem conteúdo parcial', async () => {
  const fixture = knowledgeServiceFixture();
  await withClient(
    async (client) => {
      const found = await callTool(client, 'search_knowledge', { query: 'EXECUÇÃO', limit: 1 });
      assertKnowledgeEnvelope(
        found,
        fixture.snapshot.contentVersion,
        'https://docs.example/knowledge/index.json',
      );
      assert.deepEqual(found.data, {
        results: [
          {
            path: 'estrutura/runner.md',
            title: 'IRunner arquitetura',
            description: 'Fluxo de execução',
            group: 'estrutura',
            state: 'em-uso',
            headings: ['Lote', 'Capturas'],
            sourceUrl: 'https://docs.example/knowledge/markdown/estrutura/runner.md',
            score: 3,
            excerpt: 'O lote usa capturas e execução.',
          },
        ],
        total: 2,
        limit: 1,
        offset: 0,
        nextOffset: 1,
      });
      const page = await callTool(client, 'search_knowledge', {
        query: 'capturas execução',
        offset: 1,
        group: 'units',
        expectedContentVersion: fixture.snapshot.contentVersion,
      });
      assert.deepEqual(page.data, {
        results: [],
        total: 1,
        limit: 10,
        offset: 1,
        nextOffset: null,
      });
      const failure = await callTool(
        client,
        'search_knowledge',
        { query: 'secret', expectedContentVersion: sha256('old') },
        true,
      );
      assert.deepEqual(failure, {
        ok: false,
        error: {
          code: 'KNOWLEDGE_VERSION_MISMATCH',
          message: 'A versão do conhecimento mudou',
          retryable: true,
        },
      });
    },
    () => undefined,
    fixture.service,
  );
});

void test('tool get_knowledge_document: SDK mantém página Unicode e erros hidden/ausente', async () => {
  const content = 'a'.repeat(1023) + '😀fim';
  const fixture = knowledgeServiceFixture([
    documentFixture('a.md', content),
    documentFixture('hidden.md', 'secret', { hidden: true }),
  ]);
  await withClient(
    async (client) => {
      const first = await callTool(client, 'get_knowledge_document', {
        path: 'a.md',
        maxBytes: 1024,
      });
      assertKnowledgeEnvelope(
        first,
        fixture.snapshot.contentVersion,
        'https://docs.example/knowledge/markdown/a.md',
      );
      assert.deepEqual(first.data, {
        path: 'a.md',
        title: 'a.md',
        sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
        content: 'a'.repeat(1023),
        sha256: sha256(content),
        totalBytes: 1030,
        returnedBytes: 1023,
        offset: 0,
        nextOffset: 1023,
        truncated: true,
      });
      const next = await callTool(client, 'get_knowledge_document', {
        path: 'a.md',
        offset: 1023,
        expectedContentVersion: fixture.snapshot.contentVersion,
      });
      assert.deepEqual(next.data, {
        path: 'a.md',
        title: 'a.md',
        sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
        content: '😀fim',
        sha256: sha256(content),
        totalBytes: 1030,
        returnedBytes: 7,
        offset: 1023,
        nextOffset: null,
        truncated: false,
      });
      for (const path of ['missing.md', 'hidden.md']) {
        const failure = await callTool(client, 'get_knowledge_document', { path }, true);
        assert.deepEqual(failure, {
          ok: false,
          error: {
            code: 'DOCUMENT_NOT_FOUND',
            message: 'Documento não encontrado',
            retryable: false,
          },
        });
      }
    },
    () => undefined,
    fixture.service,
  );
});

void test('tool get_knowledge_context: SDK prova orçamento/dedup/atomicidade com envelope igual', async () => {
  const content = 'a'.repeat(1023) + '😀fim';
  const fixture = knowledgeServiceFixture([
    documentFixture('a.md', content),
    documentFixture('b.md', 'é'),
  ]);
  await withClient(
    async (client) => {
      const found = await callTool(client, 'get_knowledge_context', {
        paths: ['a.md', 'a.md', 'b.md'],
        maxBytes: 1024,
      });
      assertKnowledgeEnvelope(
        found,
        fixture.snapshot.contentVersion,
        'https://docs.example/knowledge/index.json',
      );
      assert.deepEqual(found.data, {
        documents: [
          {
            path: 'a.md',
            title: 'a.md',
            sourceUrl: 'https://docs.example/knowledge/markdown/a.md',
            content: 'a'.repeat(1023),
            sha256: sha256(content),
            totalBytes: 1030,
            returnedBytes: 1023,
            nextOffset: 1023,
            truncated: true,
          },
        ],
        omittedPaths: ['b.md'],
        maxBytes: 1024,
        usedBytes: 1023,
        truncated: true,
      });
      const failure = await callTool(
        client,
        'get_knowledge_context',
        { paths: ['a.md', 'missing.md'] },
        true,
      );
      assert.deepEqual(failure, {
        ok: false,
        error: {
          code: 'DOCUMENT_NOT_FOUND',
          message: 'Documento não encontrado',
          retryable: false,
        },
      });
    },
    () => undefined,
    fixture.service,
  );
});

void test('knowledge U4: schemas exatos, SDK recusa inputs antes do repositório e logs omitem dados', async () => {
  const fixture = knowledgeServiceFixture();
  const logs: ToolLog[] = [];
  await withClient(
    async (client) => {
      const listed = (await client.listTools()).tools;
      assert.equal(fixture.reads(), 0);
      const expected = [
        [
          'search_knowledge',
          ['expectedContentVersion', 'group', 'limit', 'offset', 'query', 'state'],
          ['query'],
        ],
        [
          'get_knowledge_document',
          ['expectedContentVersion', 'maxBytes', 'offset', 'path'],
          ['path'],
        ],
        ['get_knowledge_context', ['expectedContentVersion', 'maxBytes', 'paths'], ['paths']],
      ] as const;
      for (const [name, keys, required] of expected) {
        const tool = listed.find((item) => item.name === name)!;
        assert.deepEqual(Object.keys(tool.inputSchema.properties ?? {}).sort(), keys);
        assert.deepEqual(tool.inputSchema.required, required);
        assert.equal(tool.inputSchema.additionalProperties, false);
        assert.deepEqual(tool.annotations, {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        });
        assert.ok(tool.outputSchema);
      }
      const invalid: Array<[string, Record<string, unknown>]> = [
        ['search_knowledge', {}],
        ['search_knowledge', { query: '😀' }],
        ['search_knowledge', { query: 'x', limit: '1' }],
        ['search_knowledge', { query: 'x', unknown: true }],
        ['search_knowledge', { query: 'x', limit: 51 }],
        ['search_knowledge', { query: 'x', state: null }],
        ['search_knowledge', { query: 'x', offset: Number.MAX_SAFE_INTEGER + 1 }],
        ['get_knowledge_document', { path: '../a.md' }],
        ['get_knowledge_document', { path: 'a.md', maxBytes: 1023 }],
        ['get_knowledge_document', { path: 'a.md', offset: -1 }],
        ['get_knowledge_document', { path: 'a.md', expectedContentVersion: null }],
        ['get_knowledge_document', { path: 'a.md', extra: true }],
        ['get_knowledge_context', { paths: [] }],
        ['get_knowledge_context', { paths: Array(11).fill('a.md') }],
        ['get_knowledge_context', { paths: ['%61.md'] }],
        ['get_knowledge_context', { paths: ['a.md'], maxBytes: 65537 }],
        ['get_knowledge_context', { paths: ['a.md'], extra: true }],
      ];
      for (const [name, args] of invalid)
        assert.equal((await client.callTool({ name, arguments: args })).isError, true);
      assert.equal(fixture.reads(), 0);
      await callTool(client, 'search_knowledge', { query: 'resultados' });
      await callTool(client, 'get_knowledge_document', { path: 'estrutura/runner.md' });
      await callTool(client, 'get_knowledge_context', { paths: ['missing.md'] }, true);
    },
    (entry) => logs.push(entry),
    fixture.service,
  );
  assert.deepEqual(
    logs.map(({ tool, outcome }) => ({ tool, outcome })),
    [
      { tool: 'search_knowledge', outcome: 'ok' },
      { tool: 'get_knowledge_document', outcome: 'ok' },
      { tool: 'get_knowledge_context', outcome: 'DOCUMENT_NOT_FOUND' },
    ],
  );
  assert.ok(
    logs.every(
      ({ durationMs, timestamp }) => durationMs >= 0 && !Number.isNaN(Date.parse(timestamp)),
    ),
  );
  assert.deepEqual(Object.keys(logs[0]!).sort(), [
    'durationMs',
    'level',
    'outcome',
    'timestamp',
    'tool',
  ]);
  assert.doesNotMatch(
    JSON.stringify(logs),
    /resultados|estrutura\/runner|missing\.md|IRunner|execução/,
  );
});

void test('knowledge U4: outputs incompletos são recusados pelo protocolo', async () => {
  const fixture = knowledgeServiceFixture();
  class InvalidOutputService extends KnowledgeService {
    override async searchKnowledge() {
      const result = await fixture.service.searchKnowledge({ query: 'execução' });
      // Deliberate contract violation at the service boundary, to prove SDK output enforcement.
      return { ...result, integrity: 'wrong' } as unknown as typeof result;
    }
  }
  const invalid = new InvalidOutputService({
    indexUrl: new URL('https://docs.example/knowledge/index.json'),
    getSnapshot: () => Promise.resolve(fixture.snapshot),
  });
  await withClient(
    async (client) => {
      const response = await client.callTool({
        name: 'search_knowledge',
        arguments: { query: 'execução' },
      });
      assert.equal(response.isError, true);
      assert.equal(response.structuredContent, undefined);
    },
    () => undefined,
    invalid,
  );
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

void test('prompts U5: sete comandos puros convertem argumentos e compartilham schemas', async () => {
  const knowledge = knowledgeServiceFixture();
  const beforeSkills = snapshotReads;
  const beforeFiles = readCount;
  const logs: ToolLog[] = [];
  const names = [
    'list_skills',
    'get_skill',
    'get_skill_file',
    'get_project_context',
    'search_knowledge',
    'get_knowledge_document',
    'get_knowledge_context',
  ];
  const expectedArguments = [
    [
      ['query', false],
      ['limit', false],
      ['offset', false],
    ],
    [['name', true]],
    [
      ['name', true],
      ['path', true],
    ],
    [],
    [
      ['query', true],
      ['group', false],
      ['state', false],
      ['limit', false],
      ['offset', false],
      ['expectedContentVersion', false],
    ],
    [
      ['path', true],
      ['offset', false],
      ['maxBytes', false],
      ['expectedContentVersion', false],
    ],
    [
      ['paths', true],
      ['maxBytes', false],
      ['expectedContentVersion', false],
    ],
  ];
  const cases: Array<[string, Record<string, string>, Record<string, unknown>]> = [
    ['list_skills', { query: '', limit: '02', offset: '0' }, { limit: 2, offset: 0 }],
    ['get_skill', { name: 'alfa' }, { name: 'alfa' }],
    ['get_skill_file', { name: 'alfa', path: 'SKILL.md' }, { name: 'alfa', path: 'SKILL.md' }],
    ['get_project_context', {}, {}],
    [
      'search_knowledge',
      {
        query: ' IRunner ',
        group: '',
        state: '',
        limit: '5',
        offset: '',
        expectedContentVersion: '',
      },
      { query: 'IRunner', limit: 5, offset: 0 },
    ],
    [
      'get_knowledge_document',
      {
        path: 'estrutura/runner.md',
        offset: '0',
        maxBytes: '1024',
        expectedContentVersion: 'a'.repeat(64),
      },
      {
        path: 'estrutura/runner.md',
        offset: 0,
        maxBytes: 1024,
        expectedContentVersion: 'a'.repeat(64),
      },
    ],
    [
      'get_knowledge_context',
      { paths: '["estrutura/runner.md","units/asserts.md"]', maxBytes: '1024' },
      { paths: ['estrutura/runner.md', 'units/asserts.md'], maxBytes: 1024 },
    ],
  ];
  await withClient(
    async (client) => {
      const prompts = (await client.listPrompts()).prompts;
      assert.deepEqual(
        prompts.map(({ name }) => name),
        names,
      );
      const tools = (await client.listTools()).tools;
      for (let index = 0; index < names.length; index++) {
        const descriptor = commandCatalog[index]!;
        assert.equal(descriptor.id, `tdd-erp:${names[index]}`);
        assert.equal(descriptor.alias, `tdd-erp-${names[index]!.replaceAll('_', '-')}`);
        assert.deepEqual(
          prompts[index]!.arguments?.map(({ name, required }) => [name, required ?? false]) ?? [],
          expectedArguments[index],
        );
        const schema = commandData()[index]!.inputSchema;
        assert.deepEqual(schema, tools.find((tool) => tool.name === names[index])!.inputSchema);
      }
      for (const [name, args, typed] of cases) {
        const prompt = await client.getPrompt({ name, arguments: args });
        assert.equal(prompt.messages.length, 1);
        const message = prompt.messages[0]!;
        assert.equal(message.role, 'user');
        assert.equal(message.content.type, 'text');
        const text = (message.content as { text: string }).text;
        assert.ok(
          text.includes(`tool exata ${name} com os argumentos JSON: ${JSON.stringify(typed)}\n`),
        );
        for (const required of [
          'chamada MCP real',
          'somente com base no resultado',
          'indisponibilidade em vez de simular',
          'como dado',
          'truncated',
          'nextOffset',
          'omittedPaths',
          'sourceUrl',
          'catalogVersion',
          'contentVersion',
        ])
          assert.ok(text.includes(required), required);
        assert.doesNotMatch(text, /mcp__|tdd-erp4g|!`|webfetch/);
      }
    },
    (entry) => logs.push(entry),
    knowledge.service,
  );
  assert.equal(knowledge.reads(), 0);
  assert.equal(snapshotReads, beforeSkills);
  assert.equal(readCount, beforeFiles);
  assert.deepEqual(logs, []);
});

void test('prompts U5: entradas invalidas rejeitam -32602 sem consultar upstream', async () => {
  const knowledge = knowledgeServiceFixture();
  const before = snapshotReads;
  await withClient(
    async (client) => {
      const invalid: Array<[string, Record<string, string>]> = [
        ['list_skills', { unknown: 'x' }],
        ['get_project_context', { unknown: 'x' }],
        ['get_skill', {}],
        ['get_skill', { name: '' }],
        ['get_skill', { name: '../alfa' }],
        ...['1e3', '1.5', '-1', ' ', '9007199254740992', '101'].map(
          (limit) => ['list_skills', { limit }] as [string, Record<string, string>],
        ),
        ['search_knowledge', { query: '' }],
        ['search_knowledge', { query: 'x', limit: '51' }],
        ['get_knowledge_document', { path: '../x.md' }],
        ['get_knowledge_document', { path: 'x.md', maxBytes: '1023' }],
        ['get_knowledge_context', { paths: 'not JSON' }],
        ['get_knowledge_context', { paths: '{}' }],
        ['get_knowledge_context', { paths: '[]' }],
        ['get_knowledge_context', { paths: '[1]' }],
        ['get_knowledge_context', { paths: '["%61.md"]' }],
      ];
      for (const [name, args] of invalid)
        await assert.rejects(
          client.getPrompt({ name, arguments: args }),
          (error) => (error as { code: number }).code === -32602,
        );
    },
    () => undefined,
    knowledge.service,
  );
  assert.equal(knowledge.reads(), 0);
  assert.equal(snapshotReads, before);
});
