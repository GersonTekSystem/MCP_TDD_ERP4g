import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import type { CatalogSnapshot, ContentDescriptor } from '../src/catalog/repository.js';
import type { Catalog } from '../src/catalog/schema.js';
import { ServiceError } from '../src/errors.js';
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

void test('tool list_skills: filtra, ordena e pagina', async () => {
  const result = await service.listSkills({ query: 'ção', limit: 1, offset: 0 });
  assert.equal(result.sourceUrl, 'https://docs.example/skills/index.json');
  assert.deepEqual(result.data, {
    skills: [{ name: 'alfa', description: 'Criação de casos' }],
    total: 2,
    limit: 1,
    offset: 0,
    nextOffset: 1,
  });
});

void test('tool get_skill: entrega instrução integral e manifesto de apoio', async () => {
  const result = await service.getSkill('alfa');
  assert.equal(result.data.content, '# Alfa\r\n');
  assert.equal(result.data.files[1]?.path, 'references/example.json');
  assert.deepEqual(result.data.download, {
    url: 'https://docs.example/downloads/alfa.zip',
    sha256: catalog.skills[1]!.zipSha256,
    verified: false,
  });
});

void test('tool get_skill_file: valida e devolve somente o apoio solicitado', async () => {
  const result = await service.getSkillFile('alfa', 'references/example.json');
  assert.equal(result.data.kind, 'text');
  assert.equal(result.data.content, '{"ok":true}\n');
  assert.equal(result.data.mimeType, 'application/json');

  await assert.rejects(
    service.getSkillFile('alfa', 'unknown.txt'),
    (error: unknown) => error instanceof ServiceError && error.code === 'FILE_NOT_FOUND',
  );
});

void test('tool get_project_context: entrega AGENTS.md com hash e proveniência', async () => {
  const result = await service.getProjectContext();
  assert.equal(result.data.content, '# Agents\n');
  assert.equal(result.data.sha256, catalog.agents.sha256);
  assert.equal(result.catalogVersion, snapshot.catalogVersion);
});
