import * as z from 'zod/v4';

import { ServiceError } from '../errors.js';

export const KNOWLEDGE_INDEX_LIMIT = 2_097_152;
export const KNOWLEDGE_DOCUMENT_LIMIT = 2_097_152;
export const KNOWLEDGE_CORPUS_LIMIT = 16_777_216;
export const KNOWLEDGE_LOAD_TIMEOUT_MS = 30_000;
export const KNOWLEDGE_CONCURRENCY = 4;

export const contentVersionSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const knowledgePathSchema = z
  .string()
  .min(1)
  .max(240)
  .refine(
    (path) =>
      path.endsWith('.md') &&
      path
        .split('/')
        .every(
          (segment) => segment !== '.' && segment !== '..' && /^[A-Za-z0-9._-]+$/.test(segment),
        ),
  );

export function lexicalTokens(text: string): string[] {
  return [
    ...new Set(
      text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .match(/[a-z0-9]+/g) ?? [],
    ),
  ];
}

const metadataSchema = z.object({
  path: knowledgePathSchema,
  title: z.string().min(1).max(500),
  description: z.string().max(4000),
  state: z.string().max(80),
  navigation: z.looseObject({ grupo: z.string().min(1).max(100) }),
  hidden: z.boolean(),
  headings: z.array(z.string().max(500)).max(200),
});

const knowledgeIndexSchema = z
  .object({
    contentVersion: contentVersionSchema,
    documents: z.array(metadataSchema).max(1000),
  })
  .superRefine((index, context) => {
    const seen = new Set<string>();
    for (const [i, document] of index.documents.entries()) {
      if (seen.has(document.path))
        context.addIssue({
          code: 'custom',
          message: 'Path duplicado',
          path: ['documents', i, 'path'],
        });
      seen.add(document.path);
    }
  });

const expectedVersion = { expectedContentVersion: contentVersionSchema.optional() };
export const searchKnowledgeInputSchema = z.strictObject({
  query: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((value) => lexicalTokens(value).length > 0),
  group: z.string().min(1).max(100).optional(),
  state: z.string().max(80).optional(),
  limit: z.int().min(1).max(50).default(10),
  offset: z.int().min(0).default(0),
  ...expectedVersion,
});
export const getKnowledgeDocumentInputSchema = z.strictObject({
  path: knowledgePathSchema,
  offset: z.int().min(0).default(0),
  maxBytes: z.int().min(1024).max(65_536).default(16_384),
  ...expectedVersion,
});
export const getKnowledgeContextInputSchema = z.strictObject({
  paths: z.array(knowledgePathSchema).min(1).max(10),
  maxBytes: z.int().min(1024).max(65_536).default(24_576),
  ...expectedVersion,
});

export type KnowledgeIndex = z.infer<typeof knowledgeIndexSchema>;
export type SearchKnowledgeInput = z.input<typeof searchKnowledgeInputSchema>;
export type GetKnowledgeDocumentInput = z.input<typeof getKnowledgeDocumentInputSchema>;
export type GetKnowledgeContextInput = z.input<typeof getKnowledgeContextInputSchema>;

export interface KnowledgeDocument {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly state: string;
  readonly group: string;
  readonly headings: readonly string[];
  readonly hidden: boolean;
  readonly content: string;
  readonly contentBytes: number;
  readonly sha256: string;
  readonly sourceUrl: string;
}
export interface KnowledgeSnapshot {
  readonly contentVersion: string;
  readonly fetchedAt: string;
  readonly expiresAt: number;
  readonly documents: readonly KnowledgeDocument[];
}

export function parseKnowledgeIndex(bytes: Uint8Array): KnowledgeIndex {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return knowledgeIndexSchema.parse(JSON.parse(text) as unknown);
  } catch {
    throw new ServiceError('KNOWLEDGE_INDEX_INVALID', 'O índice de conhecimento é inválido', false);
  }
}
