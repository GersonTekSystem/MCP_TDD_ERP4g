import { extname } from 'node:path';

import type { CatalogSnapshot, ContentDescriptor } from '../catalog/repository.js';
import type { CatalogSkill } from '../catalog/schema.js';
import { ServiceError } from '../errors.js';

export interface CatalogReader {
  indexUrl: URL;
  getSnapshot(): Promise<CatalogSnapshot>;
  readVerified(snapshot: CatalogSnapshot, descriptor: ContentDescriptor): Promise<Uint8Array>;
  resolve(path: string): URL;
}

export interface Success<T> {
  ok: true;
  sourceUrl: string;
  catalogVersion: string;
  catalogFetchedAt: string;
  data: T;
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ServiceError('CONTENT_ENCODING_INVALID', 'O arquivo não contém UTF-8 válido', false);
  }
}

const textExtensions = new Set([
  '.md',
  '.txt',
  '.json',
  '.yaml',
  '.yml',
  '.csv',
  '.sql',
  '.pas',
  '.ts',
  '.js',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.xml',
  '.html',
  '.css',
  '.ini',
  '.toml',
]);

export class SkillsService {
  constructor(private readonly repository: CatalogReader) {}

  async listSkills(
    input: {
      query?: string | undefined;
      limit?: number | undefined;
      offset?: number | undefined;
    } = {},
  ) {
    const snapshot = await this.repository.getSnapshot();
    const query = input.query?.trim().toLowerCase() ?? '';
    const limit = input.limit ?? 50;
    const offset = input.offset ?? 0;
    const filtered = snapshot.catalog.skills
      .filter(
        (skill) =>
          query === '' ||
          skill.name.toLowerCase().includes(query) ||
          skill.description.toLowerCase().includes(query),
      )
      .sort((left, right) => left.name.localeCompare(right.name, 'en'));
    const skills = filtered.slice(offset, offset + limit).map(({ name, description }) => ({
      name,
      description,
    }));
    const next = offset + skills.length;
    return this.success(snapshot, this.repository.indexUrl, {
      skills,
      total: filtered.length,
      limit,
      offset,
      nextOffset: next < filtered.length ? next : null,
    });
  }

  async getSkill(name: string) {
    const snapshot = await this.repository.getSnapshot();
    const skill = this.findSkill(snapshot, name);
    const descriptor = skill.files.find((file) => file.path === 'SKILL.md')!;
    const content = decodeText(await this.repository.readVerified(snapshot, descriptor));
    return this.success(snapshot, this.repository.resolve(skill.markdown), {
      name: skill.name,
      description: skill.description,
      content,
      sha256: descriptor.sha256,
      files: skill.files.map((file) => ({
        path: file.path,
        url: this.repository.resolve(file.url).href,
        sha256: file.sha256,
        size: file.size,
      })),
      download: {
        url: this.repository.resolve(skill.download).href,
        sha256: skill.zipSha256,
        verified: false as const,
      },
    });
  }

  async getSkillFile(name: string, path: string) {
    const snapshot = await this.repository.getSnapshot();
    const skill = this.findSkill(snapshot, name);
    const descriptor = skill.files.find((file) => file.path === path);
    if (descriptor === undefined) {
      throw new ServiceError('FILE_NOT_FOUND', 'Arquivo da skill não encontrado', false);
    }
    const bytes = await this.repository.readVerified(snapshot, descriptor);
    const extension = extname(path).toLowerCase();
    const source = this.repository.resolve(descriptor.url);
    const common = {
      name,
      path,
      sha256: descriptor.sha256,
      size: descriptor.size,
      verified: true as const,
    };
    if (!textExtensions.has(extension)) {
      return this.success(snapshot, source, {
        ...common,
        kind: 'binary' as const,
        downloadUrl: source.href,
      });
    }
    return this.success(snapshot, source, {
      ...common,
      kind: 'text' as const,
      content: decodeText(bytes),
      mimeType:
        extension === '.md'
          ? 'text/markdown'
          : extension === '.json'
            ? 'application/json'
            : 'text/plain',
    });
  }

  async getProjectContext() {
    const snapshot = await this.repository.getSnapshot();
    const descriptor = snapshot.catalog.agents;
    const source = this.repository.resolve(descriptor.markdown);
    const content = decodeText(
      await this.repository.readVerified(snapshot, {
        url: descriptor.markdown,
        sha256: descriptor.sha256,
      }),
    );
    return this.success(snapshot, source, { content, sha256: descriptor.sha256 });
  }

  private findSkill(snapshot: CatalogSnapshot, name: string): CatalogSkill {
    const skill = snapshot.catalog.skills.find((candidate) => candidate.name === name);
    if (skill === undefined) {
      throw new ServiceError('SKILL_NOT_FOUND', 'Skill não encontrada', false);
    }
    return skill;
  }

  private success<T>(snapshot: CatalogSnapshot, source: URL, data: T): Success<T> {
    return {
      ok: true,
      sourceUrl: source.href,
      catalogVersion: snapshot.catalogVersion,
      catalogFetchedAt: snapshot.fetchedAt,
      data,
    };
  }
}
