import { createHash } from 'node:crypto';

import { ServiceError } from '../errors.js';
import { fetchBytes } from './fetch.js';
import { type Catalog, parseCatalog, resolveCatalogUrl } from './schema.js';

const INDEX_LIMIT = 1_048_576;
const FILE_LIMIT = 2_097_152;

export interface CatalogSnapshot {
  catalog: Catalog;
  catalogVersion: string;
  fetchedAt: string;
  expiresAt: number;
}

export interface ContentDescriptor {
  url: string;
  sha256: string;
  size?: number;
}

export interface CatalogRepositoryOptions {
  baseUrl: URL;
  cacheTtlMs: number;
  timeoutMs: number;
  now?: () => number;
}

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

export class CatalogRepository {
  readonly indexUrl: URL;
  private readonly now: () => number;
  private snapshot: CatalogSnapshot | undefined;
  private loading: Promise<CatalogSnapshot> | undefined;

  constructor(private readonly options: CatalogRepositoryOptions) {
    this.indexUrl = new URL('/skills/index.json', options.baseUrl);
    this.now = options.now ?? Date.now;
  }

  async getSnapshot(): Promise<CatalogSnapshot> {
    const current = this.snapshot;
    if (current !== undefined && this.now() < current.expiresAt) return current;
    if (this.loading !== undefined) return this.loading;

    const loading = this.loadSnapshot();
    this.loading = loading;
    try {
      return await loading;
    } finally {
      if (this.loading === loading) this.loading = undefined;
    }
  }

  async readVerified(
    snapshot: CatalogSnapshot,
    descriptor: ContentDescriptor,
  ): Promise<Uint8Array> {
    const url = resolveCatalogUrl(this.options.baseUrl, descriptor.url);
    const bytes = await fetchBytes(url, {
      maxBytes: descriptor.size ?? FILE_LIMIT,
      timeoutMs: this.options.timeoutMs,
    });
    const validSize = descriptor.size === undefined || bytes.byteLength === descriptor.size;
    if (!validSize || sha256(bytes) !== descriptor.sha256) {
      if (this.snapshot === snapshot) this.snapshot = undefined;
      throw new ServiceError('INTEGRITY_MISMATCH', 'O conteúdo diverge do catálogo', true);
    }
    return bytes;
  }

  resolve(path: string): URL {
    return resolveCatalogUrl(this.options.baseUrl, path);
  }

  private async loadSnapshot(): Promise<CatalogSnapshot> {
    const bytes = await fetchBytes(this.indexUrl, {
      maxBytes: INDEX_LIMIT,
      timeoutMs: this.options.timeoutMs,
    });
    let catalog: Catalog;
    try {
      catalog = parseCatalog(bytes, this.options.baseUrl);
    } catch {
      throw new ServiceError('CATALOG_INVALID', 'O catálogo de skills é inválido', false);
    }
    const fetchedAtMs = this.now();
    const snapshot: CatalogSnapshot = {
      catalog,
      catalogVersion: sha256(bytes),
      fetchedAt: new Date(fetchedAtMs).toISOString(),
      expiresAt: fetchedAtMs + this.options.cacheTtlMs,
    };
    this.snapshot = snapshot;
    return snapshot;
  }
}
