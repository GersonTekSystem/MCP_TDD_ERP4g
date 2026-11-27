import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

import { catalogFilePathSchema } from '../catalog/schema.js';
import { ServiceError } from '../errors.js';
import {
  contentVersionSchema,
  getKnowledgeContextInputSchema,
  getKnowledgeDocumentInputSchema,
  searchKnowledgeInputSchema,
} from '../knowledge/schema.js';
import type { KnowledgeService } from '../knowledge/service.js';
import type { SkillsService } from '../skills/service.js';
import { SERVICE_NAME, SERVICE_VERSION } from '../version.js';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const failureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
  }),
});

const provenanceSchema = {
  ok: z.literal(true),
  sourceUrl: z.url(),
  catalogVersion: z.string().regex(/^[a-f0-9]{64}$/),
  catalogFetchedAt: z.iso.datetime(),
};

const skillSummarySchema = z.object({ name: z.string(), description: z.string() });
const fileMetadataSchema = z.object({
  path: z.string(),
  url: z.url(),
  sha256: z.string(),
  size: z.number().int(),
});

const knowledgeProvenanceSchema = {
  ok: z.literal(true),
  sourceUrl: z.url(),
  contentVersion: contentVersionSchema,
  knowledgeFetchedAt: z.iso.datetime(),
  integrity: z.literal('corpus-sha256'),
};
const documentPageSchema = {
  path: z.string(),
  title: z.string(),
  sourceUrl: z.url(),
  content: z.string(),
  sha256: contentVersionSchema,
  totalBytes: z.int().min(0),
  returnedBytes: z.int().min(0),
  nextOffset: z.int().min(0).nullable(),
  truncated: z.boolean(),
};
const knowledgeOutputs = {
  search: z.union([
    z.strictObject({
      ...knowledgeProvenanceSchema,
      data: z.strictObject({
        results: z.array(
          z.strictObject({
            path: z.string(),
            title: z.string(),
            description: z.string(),
            group: z.string(),
            state: z.string(),
            headings: z.array(z.string()),
            sourceUrl: z.url(),
            score: z.int().min(1),
            excerpt: z.string(),
          }),
        ),
        total: z.int().min(0),
        limit: z.int().min(1).max(50),
        offset: z.int().min(0),
        nextOffset: z.int().min(0).nullable(),
      }),
    }),
    failureSchema,
  ]),
  document: z.union([
    z.strictObject({
      ...knowledgeProvenanceSchema,
      data: z.strictObject({ ...documentPageSchema, offset: z.int().min(0) }),
    }),
    failureSchema,
  ]),
  context: z.union([
    z.strictObject({
      ...knowledgeProvenanceSchema,
      data: z.strictObject({
        documents: z.array(z.strictObject(documentPageSchema)),
        omittedPaths: z.array(z.string()),
        maxBytes: z.int().min(1024).max(65_536),
        usedBytes: z.int().min(0),
        truncated: z.boolean(),
      }),
    }),
    failureSchema,
  ]),
};

const outputs = {
  list: z.union([
    z.object({
      ...provenanceSchema,
      data: z.object({
        skills: z.array(skillSummarySchema),
        total: z.number().int(),
        limit: z.number().int(),
        offset: z.number().int(),
        nextOffset: z.number().int().nullable(),
      }),
    }),
    failureSchema,
  ]),
  skill: z.union([
    z.object({
      ...provenanceSchema,
      data: z.object({
        name: z.string(),
        description: z.string(),
        content: z.string(),
        sha256: z.string(),
        files: z.array(fileMetadataSchema),
        download: z.object({ url: z.url(), sha256: z.string(), verified: z.literal(false) }),
      }),
    }),
    failureSchema,
  ]),
  file: z.union([
    z.object({
      ...provenanceSchema,
      data: z.union([
        z.object({
          name: z.string(),
          path: z.string(),
          sha256: z.string(),
          size: z.number().int(),
          verified: z.literal(true),
          kind: z.literal('text'),
          content: z.string(),
          mimeType: z.string(),
        }),
        z.object({
          name: z.string(),
          path: z.string(),
          sha256: z.string(),
          size: z.number().int(),
          verified: z.literal(true),
          kind: z.literal('binary'),
          downloadUrl: z.url(),
        }),
      ]),
    }),
    failureSchema,
  ]),
  context: z.union([
    z.object({
      ...provenanceSchema,
      data: z.object({ content: z.string(), sha256: z.string() }),
    }),
    failureSchema,
  ]),
};

export interface ToolLog {
  timestamp: string;
  level: 'info' | 'error';
  tool: string;
  durationMs: number;
  outcome: string;
}

export type ToolLogger = (entry: ToolLog) => void;

function result(envelope: object, isError = false) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(envelope) }],
    structuredContent: envelope as Record<string, unknown>,
    ...(isError ? { isError: true } : {}),
  };
}

function handler(tool: string, logger: ToolLogger, operation: () => Promise<object>) {
  return async () => {
    const started = performance.now();
    try {
      const envelope = await operation();
      logger({
        timestamp: new Date().toISOString(),
        level: 'info',
        tool,
        durationMs: Math.round(performance.now() - started),
        outcome: 'ok',
      });
      return result(envelope);
    } catch (error) {
      const failure =
        error instanceof ServiceError
          ? error
          : new ServiceError('INTERNAL_ERROR', 'Falha interna ao executar a ferramenta', false);
      logger({
        timestamp: new Date().toISOString(),
        level: 'error',
        tool,
        durationMs: Math.round(performance.now() - started),
        outcome: failure.code,
      });
      return result(
        {
          ok: false,
          error: {
            code: failure.code,
            message: failure.message,
            retryable: failure.retryable,
          },
        },
        true,
      );
    }
  };
}

export function createMcpServer(
  service: SkillsService,
  knowledge: KnowledgeService,
  logger: ToolLogger = (entry) => console.log(JSON.stringify(entry)),
): McpServer {
  const server = new McpServer({ name: SERVICE_NAME, version: SERVICE_VERSION });

  server.registerTool(
    'list_skills',
    {
      description: 'Lista as skills publicadas no catálogo TDD ERP.',
      annotations,
      inputSchema: z
        .object({
          query: z.string().max(200).optional(),
          limit: z.number().int().min(1).max(100).optional(),
          offset: z.number().int().min(0).optional(),
        })
        .strict(),
      outputSchema: outputs.list,
    },
    (input) => handler('list_skills', logger, () => service.listSkills(input))(),
  );

  server.registerTool(
    'get_skill',
    {
      description: 'Obtém o SKILL.md e o manifesto de arquivos de uma skill.',
      annotations,
      inputSchema: z.object({ name: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }).strict(),
      outputSchema: outputs.skill,
    },
    ({ name }) => handler('get_skill', logger, () => service.getSkill(name))(),
  );

  server.registerTool(
    'get_skill_file',
    {
      description: 'Obtém um arquivo de apoio declarado por uma skill.',
      annotations,
      inputSchema: z
        .object({
          name: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
          path: catalogFilePathSchema,
        })
        .strict(),
      outputSchema: outputs.file,
    },
    ({ name, path }) => handler('get_skill_file', logger, () => service.getSkillFile(name, path))(),
  );

  server.registerTool(
    'get_project_context',
    {
      description: 'Obtém o AGENTS.md publicado para o projeto TDD ERP.',
      annotations,
      inputSchema: z.object({}).strict(),
      outputSchema: outputs.context,
    },
    handler('get_project_context', logger, () => service.getProjectContext()),
  );

  server.registerTool(
    'search_knowledge',
    {
      description:
        'Pesquisa arquitetura, units, guias e casos TDD ERP no corpus validado. Retorna sourceUrl/contentVersion para citar a origem e encadear leituras.',
      annotations,
      inputSchema: searchKnowledgeInputSchema,
      outputSchema: knowledgeOutputs.search,
    },
    (input) => handler('search_knowledge', logger, () => knowledge.searchKnowledge(input))(),
  );
  server.registerTool(
    'get_knowledge_document',
    {
      description:
        'Lê um Markdown TDD ERP por path do índice, com offset em pontos de código e limite UTF-8. Use nextOffset e expectedContentVersion para continuar.',
      annotations,
      inputSchema: getKnowledgeDocumentInputSchema,
      outputSchema: knowledgeOutputs.document,
    },
    (input) => handler('get_knowledge_document', logger, () => knowledge.getDocument(input))(),
  );
  server.registerTool(
    'get_knowledge_context',
    {
      description:
        'Reúne documentos TDD ERP na ordem solicitada dentro de maxBytes UTF-8. Informa prefixos, omittedPaths e versão para continuar leituras.',
      annotations,
      inputSchema: getKnowledgeContextInputSchema,
      outputSchema: knowledgeOutputs.context,
    },
    (input) => handler('get_knowledge_context', logger, () => knowledge.getContext(input))(),
  );

  return server;
}
