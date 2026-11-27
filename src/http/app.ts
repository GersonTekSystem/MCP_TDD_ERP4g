import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { createMcpExpressApp } from '@modelcontextprotocol/express';
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';

import type { Config } from '../config.js';
import { KnowledgeRepository } from '../knowledge/repository.js';
import { KnowledgeService } from '../knowledge/service.js';
import { createMcpServer, type ToolLogger } from '../mcp/server.js';
import type { SkillsService } from '../skills/service.js';
import { SERVICE_VERSION } from '../version.js';

export interface HttpApplication {
  server: Server;
  start(port?: number): Promise<URL>;
  stop(): Promise<void>;
}

export function createHttpApplication(
  config: Config,
  service: SkillsService,
  logger?: ToolLogger,
  knowledge = new KnowledgeService(
    new KnowledgeRepository({
      baseUrl: config.catalogBaseUrl,
      cacheTtlMs: config.catalogCacheTtlMs,
      timeoutMs: config.upstreamTimeoutMs,
    }),
  ),
): HttpApplication {
  const app = createMcpExpressApp({
    host: config.host,
    allowedHosts: config.allowedHosts,
    allowedOrigins: config.allowedOrigins.map((origin) => new URL(origin).hostname),
    jsonLimit: '64kb',
  });

  app.use((request, response, next) => {
    const origin = request.header('origin');
    if (origin !== undefined && !config.allowedOrigins.includes(origin)) {
      response.status(403).json({ error: 'Origin não permitida' });
      return;
    }
    next();
  });

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok', version: SERVICE_VERSION });
  });

  app.post('/mcp', async (request, response) => {
    const mcp = createMcpServer(service, knowledge, logger);
    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch {
      if (!response.headersSent) response.status(500).json({ error: 'Falha interna do MCP' });
    } finally {
      await transport.close();
      await mcp.close();
    }
  });

  app.all('/mcp', (_request, response) => response.sendStatus(405));
  const server = createServer(app);

  return {
    server,
    async start(port = config.port) {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, config.host, () => {
          server.off('error', reject);
          resolve();
        });
      });
      const address = server.address() as AddressInfo;
      const host = config.host === '0.0.0.0' ? '127.0.0.1' : config.host;
      return new URL(`http://${host}:${address.port}`);
    },
    async stop() {
      if (!server.listening) return;
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => server.closeAllConnections(), 10_000);
        timeout.unref();
        server.close((error) => {
          clearTimeout(timeout);
          if (error !== undefined) reject(error);
          else resolve();
        });
      });
    },
  };
}
