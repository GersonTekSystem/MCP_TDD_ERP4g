import { ServiceError } from '../errors.js';
import {
  type KnowledgeSnapshot,
  type SearchKnowledgeInput,
  lexicalTokens,
  searchKnowledgeInputSchema,
} from './schema.js';

export interface KnowledgeReader {
  readonly indexUrl: URL;
  getSnapshot(): Promise<KnowledgeSnapshot>;
}

export interface KnowledgeSuccess<T> {
  ok: true;
  sourceUrl: string;
  contentVersion: string;
  knowledgeFetchedAt: string;
  integrity: 'corpus-sha256';
  data: T;
}

export class KnowledgeService {
  constructor(private readonly repository: KnowledgeReader) {}

  async searchKnowledge(input: SearchKnowledgeInput) {
    const args = searchKnowledgeInputSchema.parse(input);
    const snapshot = await this.currentSnapshot(args.expectedContentVersion);
    const tokens = lexicalTokens(args.query);
    const matches = snapshot.documents
      .flatMap((document) => {
        if (
          document.hidden ||
          (args.group !== undefined && args.group !== document.group) ||
          (args.state !== undefined && args.state !== document.state)
        )
          return [];
        const fields = [
          [new Set(lexicalTokens(document.title)), 5],
          [new Set(lexicalTokens(document.headings.join(' '))), 3],
          [new Set(lexicalTokens(document.description)), 2],
          [new Set(lexicalTokens(document.path)), 1],
          [new Set(lexicalTokens(document.content)), 1],
        ] as const;
        if (!tokens.every((token) => fields.some(([values]) => values.has(token)))) return [];
        const score = tokens.reduce(
          (sum, token) =>
            sum +
            fields.reduce((value, [values, weight]) => value + (values.has(token) ? weight : 0), 0),
          0,
        );
        const lines = document.content.split('\n').filter((line) => line.trim() !== '');
        const line =
          lines.find((value) => lexicalTokens(value).some((token) => tokens.includes(token))) ??
          lines[0] ??
          '';
        return [
          {
            path: document.path,
            title: document.title,
            description: document.description,
            group: document.group,
            state: document.state,
            headings: [...document.headings],
            sourceUrl: document.sourceUrl,
            score,
            excerpt: Array.from(line).slice(0, 200).join(''),
          },
        ];
      })
      .sort(
        (left, right) =>
          right.score - left.score ||
          (left.path < right.path ? -1 : left.path > right.path ? 1 : 0),
      );
    const results = matches.slice(args.offset, args.offset + args.limit);
    const next = args.offset + results.length;
    return this.success(snapshot, this.repository.indexUrl.href, {
      results,
      total: matches.length,
      limit: args.limit,
      offset: args.offset,
      nextOffset: next < matches.length ? next : null,
    });
  }

  private async currentSnapshot(expected: string | undefined): Promise<KnowledgeSnapshot> {
    const snapshot = await this.repository.getSnapshot();
    if (expected !== undefined && expected !== snapshot.contentVersion)
      throw new ServiceError('KNOWLEDGE_VERSION_MISMATCH', 'A versão do conhecimento mudou', true);
    return snapshot;
  }

  private success<T>(snapshot: KnowledgeSnapshot, sourceUrl: string, data: T): KnowledgeSuccess<T> {
    return {
      ok: true,
      sourceUrl,
      contentVersion: snapshot.contentVersion,
      knowledgeFetchedAt: snapshot.fetchedAt,
      integrity: 'corpus-sha256',
      data,
    };
  }
}
