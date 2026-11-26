import { createHash } from 'node:crypto';

import { fetchBytes } from '../catalog/fetch.js';
import { ServiceError } from '../errors.js';
import {
  KNOWLEDGE_CONCURRENCY,
  KNOWLEDGE_CORPUS_LIMIT,
  KNOWLEDGE_DOCUMENT_LIMIT,
  KNOWLEDGE_INDEX_LIMIT,
  KNOWLEDGE_LOAD_TIMEOUT_MS,
  type KnowledgeDocument,
  type KnowledgeSnapshot,
  parseKnowledgeIndex,
} from './schema.js';

export interface KnowledgeRepositoryOptions {
  baseUrl: URL;
  cacheTtlMs: number;
  timeoutMs: number;
  now?: () => number;
  loadTimeoutMs?: number;
}

export class KnowledgeRepository {
  readonly indexUrl: URL;
  private readonly now: () => number;
  private snapshot: KnowledgeSnapshot | undefined;
  private loading: Promise<KnowledgeSnapshot> | undefined;

  constructor(private readonly options: KnowledgeRepositoryOptions) {
    this.indexUrl = new URL('/knowledge/index.json', options.baseUrl);
    this.now = options.now ?? Date.now;
  }

  async getSnapshot(): Promise<KnowledgeSnapshot> {
    if (this.snapshot !== undefined && this.now() < this.snapshot.expiresAt) return this.snapshot;
    if (this.loading !== undefined) return this.loading;
    this.snapshot = undefined;
    const loading = this.loadSnapshot();
    this.loading = loading;
    try {
      return await loading;
    } finally {
      if (this.loading === loading) this.loading = undefined;
    }
  }

  private async loadSnapshot(): Promise<KnowledgeSnapshot> {
    const controller = new AbortController();
    let failure: Error | undefined;
    const fail = (error: unknown) => {
      if (failure === undefined)
        failure =
          error instanceof Error
            ? error
            : new ServiceError('INTERNAL_ERROR', 'Falha interna na carga', false);
      controller.abort();
    };
    const startedAt = this.now();
    const timeoutMs = this.options.loadTimeoutMs ?? KNOWLEDGE_LOAD_TIMEOUT_MS;
    const deadline = () => {
      if (this.now() - startedAt >= timeoutMs)
        fail(new ServiceError('UPSTREAM_TIMEOUT', 'A carga excedeu o tempo limite', true));
      if (failure !== undefined) throw failure;
    };
    const timer = setTimeout(
      () => fail(new ServiceError('UPSTREAM_TIMEOUT', 'A carga excedeu o tempo limite', true)),
      timeoutMs,
    );
    timer.unref();
    try {
      const indexBytes = await fetchBytes(this.indexUrl, {
        maxBytes: KNOWLEDGE_INDEX_LIMIT,
        timeoutMs: this.options.timeoutMs,
        signal: controller.signal,
      });
      deadline();
      const index = parseKnowledgeIndex(indexBytes);
      const documents = new Array<KnowledgeDocument>(index.documents.length);
      let cursor = 0;
      let receivedBytes = 0;
      const worker = async () => {
        while (failure === undefined) {
          const i = cursor++;
          const metadata = index.documents[i];
          if (metadata === undefined) return;
          try {
            deadline();
            const url = new URL(`/knowledge/markdown/${metadata.path}`, this.options.baseUrl);
            if (
              url.origin !== this.options.baseUrl.origin ||
              !url.pathname.startsWith('/knowledge/markdown/')
            )
              throw new ServiceError(
                'KNOWLEDGE_INDEX_INVALID',
                'O índice de conhecimento é inválido',
                false,
              );
            const bytes = await fetchBytes(url, {
              maxBytes: KNOWLEDGE_DOCUMENT_LIMIT,
              timeoutMs: this.options.timeoutMs,
              signal: controller.signal,
              onBytes: (count) => {
                receivedBytes += count;
                if (receivedBytes > KNOWLEDGE_CORPUS_LIMIT)
                  throw new ServiceError(
                    'UPSTREAM_TOO_LARGE',
                    'O corpus excede o limite permitido',
                    false,
                  );
                deadline();
              },
            });
            let content: string;
            try {
              content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
                .decode(bytes)
                .replace(/\r\n/g, '\n');
            } catch {
              throw new ServiceError(
                'CONTENT_ENCODING_INVALID',
                'O conteúdo não é UTF-8 válido',
                false,
              );
            }
            documents[i] = Object.freeze({
              path: metadata.path,
              title: metadata.title,
              description: metadata.description,
              state: metadata.state,
              group: metadata.navigation.grupo,
              headings: Object.freeze([...metadata.headings]),
              hidden: metadata.hidden,
              content,
              contentBytes: Buffer.byteLength(content),
              sha256: createHash('sha256').update(content).digest('hex'),
              sourceUrl: url.href,
            });
          } catch (error) {
            fail(error);
          }
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(KNOWLEDGE_CONCURRENCY, index.documents.length) }, worker),
      );
      deadline();
      const hash = createHash('sha256');
      for (const [i, document] of documents.entries()) {
        deadline();
        if (i > 0) hash.update('\n');
        hash.update(document.path).update('\n').update(document.content);
      }
      if (hash.digest('hex') !== index.contentVersion)
        throw new ServiceError('KNOWLEDGE_INTEGRITY_MISMATCH', 'O corpus diverge do índice', true);
      deadline();
      const fetchedAt = this.now();
      const snapshot: KnowledgeSnapshot = Object.freeze({
        contentVersion: index.contentVersion,
        fetchedAt: new Date(fetchedAt).toISOString(),
        expiresAt: fetchedAt + this.options.cacheTtlMs,
        documents: Object.freeze(documents),
      });
      this.snapshot = snapshot;
      return snapshot;
    } catch (error) {
      fail(error);
      throw failure ?? new ServiceError('INTERNAL_ERROR', 'Falha interna na carga', false);
    } finally {
      clearTimeout(timer);
    }
  }
}
