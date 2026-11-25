# Skills MCP MVP Design

**Spec:** .specs/features/skills-mcp-mvp/spec.md
**Status:** proposta completa para execução; nenhum comportamento implementado.
**Constitution:** [CONSTITUTION.md](../../../CONSTITUTION.md).

## Architecture Overview

Adotar um adaptador fino entre o catálogo HTTP e quatro ferramentas MCP. Cada requisição MCP utiliza servidor/transporte sem sessão conforme o SDK; o repositório de catálogo é compartilhado no processo. O estado compartilhado contém apenas um snapshot validado e sua carga em andamento.

```mermaid
flowchart LR
  C[Cliente MCP] --> H[HTTP /mcp]
  H --> M[Registro de ferramentas]
  M --> S[Serviço de skills]
  S --> R[Repositório e cache do índice]
  R --> F[Fetch limitado e validação]
  S --> F
  F --> P[Portal HTTP configurado]
  H --> L[GET /health]
```

| Alternativa considerada | Vantagem | Custo | Decisão |
| --- | --- | --- | --- |
| Adaptador do catálogo HTTP existente | Conteúdo muda sem rebuild; autoria única | Depende da origem ao renovar/ler arquivos | Adotada; corresponde à proposta aceita como base |
| Embutir skills na imagem | Consulta sem rede em runtime | Exige rebuild por atualização | Não adotada para este MVP |
| Sincronizar catálogo para banco ou volume | Permite histórico e uso offline | Adiciona persistência e sincronização | Não necessária ao escopo |

## Code Reuse Analysis

Não existe código neste repositório. Reutilização será por contrato, não por cópia de scripts do portal.

| Elemento | Fonte | Uso |
| --- | --- | --- |
| Manifesto de skills | /skills/index.json do portal | Descoberta, URLs, hashes e tamanho |
| Pacotes e instruções | /skills/ e /downloads/ | Leitura sob demanda e referências |
| Contexto do projeto | agents do manifesto | Obter AGENTS.md explicitamente |
| Servidor/transporte e cliente | SDK oficial TypeScript v2 | MCP e teste de conexão |
| Hash, HTTP e testes | APIs nativas Node | SHA-256, fetch, node:test e assert/strict |

## Components

| Componente | Local planejado | Interface de aplicação | Responsabilidade |
| --- | --- | --- | --- |
| Configuração | src/config.ts | loadConfig(env): Config | Parse e validação antes do listen |
| Schema do catálogo | src/catalog/schema.ts | parseCatalog(bytes, baseUrl): Catalog | Validação estrutural e caminhos |
| HTTP de origem | src/catalog/fetch.ts | fetchBytes(url, maxBytes, signal?): Promise<Uint8Array> | Timeout total, limite e erros HTTP |
| Repositório | src/catalog/repository.ts | getSnapshot(); readVerified(snapshot, descriptor) | TTL, single-flight, hash e tamanho |
| Serviço de skills | src/skills/service.ts | listSkills(); getSkill(); getSkillFile(); getProjectContext() | Seleção e formato dos dados de domínio |
| Adaptador MCP | src/mcp/server.ts | createMcpServer(service, logger) | Schemas, quatro tools e envelopes |
| Aplicação HTTP | src/http/app.ts | createApp(config, repository); start/close | Rotas, Origin, ciclo de vida |
| Entrada | src/index.ts | bootstrap | Configurar, iniciar e tratar sinais |
| Smoke client | scripts/smoke.mjs | CLI com --url e --mode | Exercitar servidor compilado/container |

As interfaces acima são internas propostas, não APIs atribuídas ao SDK. Implementar módulos simples e funções injetáveis; não criar framework de plugins, DI container ou abstração genérica de storage.

## Stack e dependências

Node 24; TypeScript strict com ESM/NodeNext; npm e package-lock.json.
Baseline consultada em 2026-11-25:
- @modelcontextprotocol/server 2.4.0;
- @modelcontextprotocol/node 2.1.2, peer server ^2.4.0;
- @modelcontextprotocol/express 2.0.2, peer Express 4/5 e server ^2.3.0;
- @modelcontextprotocol/client 2.4.0 apenas para desenvolvimento/testes.

Usar Express 5 e schemas Zod 4 compatíveis com os pacotes escolhidos. Fixar versões exatas disponíveis em T1 e registrar no lockfile. Reconsultar docs da versão instalada; não misturar imports do monólito @modelcontextprotocol/sdk v1 com os pacotes v2. A baseline é evidência de disponibilidade, não garantia de compatibilidade até os gates.

Testes: node:test e node:assert/strict em exatamente dois arquivos. `tests/mcp-tools.test.ts` valida as quatro Tools como uma unidade pelo cliente MCP. `tests/core.integration.test.ts` valida catálogo, cache, HTTP e container. Fixtures são construídas pelos próprios testes. Lint por ESLint com suporte TypeScript; formatação por Prettier. Ferramentas de dev não entram no runtime Docker.

## Data Models

O upstream observado fornece:

```typescript
type FileDescriptor = {
  path: string;
  url: string;
  sha256: string;
  size: number;
};
type Skill = {
  name: string;
  description: string;
  markdown: string;
  download: string;
  markdownSha256: string;
  zipSha256: string;
  files: FileDescriptor[];
};
type Catalog = {
  agents: { markdown: string; sha256: string };
  skills: Skill[];
};
type Snapshot = {
  catalog: Catalog;
  catalogVersion: string; // SHA-256 dos bytes recebidos do índice
  fetchedAt: string;      // UTC ISO 8601 após validação
  expiresAt: number;      // relógio monotônico injetável
};
```

O índice de skills não possui contentVersion. catalogVersion é calculado pelo MCP e não deve ser confundido com contentVersion do índice /knowledge. Não consultar /knowledge no MVP.

Contrato estrutural:
- skills aceita de zero a 1000 entradas; nomes únicos, 1 a 128 caracteres, padrão ^[a-z0-9]+(?:-[a-z0-9]+)*$.
- description possui 1 a 2000 caracteres após trim; preservar texto original ao devolver.
- hashes são 64 caracteres hexadecimais minúsculos.
- files contém de 1 a 100 entradas; path único, tamanho inteiro entre 0 e 2097152.
- Exigir SKILL.md; seu url e sha256 coincidem com markdown e markdownSha256.
- Campos adicionais do upstream são ignorados; não são copiados arbitrariamente para saída.
- agents é obrigatório mesmo quando a lista de skills está vazia.
- Índice inválido não gera catálogo parcial.

## URLs e limites de confiança

CATALOG_BASE_URL é uma origem HTTP(S) com caminho raiz, sem usuário, senha, query ou fragmento. Default HTTPS. HTTP só é permitido com CATALOG_ALLOW_HTTP=true para fixtures/desenvolvimento; a configuração é de quem opera o processo, nunca argumento de ferramenta.

Todos os caminhos do manifesto são absolutos relativos à origem, começando com uma única /. Adotar:
- markdown = /skills/{name}/SKILL.md;
- files[].url = /skills/{name}/{path};
- download = /downloads/{name}.zip;
- agents.markdown = /AGENTS.md.

path é relativo à pasta da skill, de 1 a 240 caracteres ASCII; segmentos admitidos contêm letras, números, ponto, sublinhado e hífen. Rejeitar segmentos vazios, . e .., barra inicial/final, barra invertida, %, ?, #, dois-pontos e caracteres de controle. Diretórios aninhados são admitidos. Essa restrição cobre o catálogo observado e evita normalizações ambíguas.

Resolver com URL e comparar origin novamente. Redirecionamentos nunca são seguidos. Aplicar timeout e limite de bytes durante leitura do stream, não apenas após arrayBuffer. Os limites contam bytes do corpo entregues pelo fetch, inclusive após descompressão. Content-Length é uma verificação antecipada adicional; não substitui a contagem.

ZIP é apenas referência com zipSha256 declarado: nunca baixar o ZIP nem afirmar que seu conteúdo foi verificado.

## Contratos das ferramentas

Todas têm readOnlyHint=true, destructiveHint=false, idempotentHint=true e openWorldHint=true. Idempotência refere-se à ausência de efeitos de escrita; o catálogo pode mudar entre chamadas. Não há necessidade de login no MVP local.

Schemas rejeitam propriedades extras. Argumentos ausentes equivalem a {} somente nas ferramentas sem parâmetros obrigatórios. Nomes de skill seguem o padrão do catálogo.

| Tool | Entrada | data na resposta de sucesso |
| --- | --- | --- |
| list_skills | query?: string até 200; limit?: inteiro 1..100, default 50; offset?: inteiro >=0, default 0 | skills: [{name, description}], total, limit, offset, nextOffset: número ou null |
| get_skill | name: string | name, description, content, sha256, files: [{path,url,sha256,size}], download: {url,sha256,verified:false} |
| get_skill_file | name: string; path: string | name, path, sha256, size, verified:true, kind; content e mimeType para texto; downloadUrl para binário |
| get_project_context | {} | content, sha256 |

Listagem: trim da query; comparação por substring em nome ou descrição usando toLowerCase, sem remover acentos. Query vazia equivale a ausência. Ordenar por name com comparação lexical ASCII ascendente; aplicar filtro antes de offset/limit. total é o total filtrado. nextOffset = offset + quantidade retornada quando ainda houver itens, senão null. Offset além do total retorna skills=[] e nextOffset=null.

get_skill sempre decodifica SKILL.md como UTF-8 estrito, preservando caracteres e quebras de linha. URLs de apoio e download são absolutas. A resposta lista metadados de apoio, sem baixá-los.

get_skill_file baixa somente o arquivo solicitado, confere hash e size. Extensões textuais, sem distinção de caixa: .md, .txt, .json, .yaml, .yml, .csv, .sql, .pas, .ts, .js, .sh, .bat, .cmd, .ps1, .xml, .html, .css, .ini e .toml. Extensão ausente ou outra é binária. Texto usa kind=text, content UTF-8 estrito e mimeType: text/markdown para .md, application/json para .json, text/plain para os demais. Binário usa kind=binary e downloadUrl; os bytes são validados mas não enviados inline. Não inferir execução pelo tipo do arquivo.

Proveniência no nível superior: sourceUrl aponta para o índice em list_skills e para o arquivo nas demais ferramentas. catalogVersion e catalogFetchedAt identificam o snapshot. sha256 de conteúdo é o digest conferido; hashes de arquivos listados são apenas os declarados.

Envelopes:
```typescript
type Success<T> = {
  ok: true;
  sourceUrl: string;
  catalogVersion: string;
  catalogFetchedAt: string;
  data: T;
};
type Failure = {
  ok: false;
  error: { code: string; message: string; retryable: boolean };
};
```

Registrar outputSchema por ferramenta aceitando sua Success ou Failure. Sucesso MCP: isError=false, structuredContent=envelope e content=[{type:"text",text:JSON.stringify(envelope)}]. Falha de domínio: mesma estrutura com Failure e isError=true. Argumentos inválidos e tool inexistente ficam sob validação/erro de protocolo do SDK, sem tentar representar toda falha de protocolo como Failure.

## Error Handling Strategy

| Condição | code | retryable | Resultado |
| --- | --- | --- | --- |
| Nome ausente no índice | SKILL_NOT_FOUND | false | Sem fetch de arquivo |
| path ausente na skill | FILE_NOT_FOUND | false | Sem fetch de arquivo |
| Índice malformado ou contrato violado | CATALOG_INVALID | false | Snapshot rejeitado |
| Redirecionamento 3xx | UPSTREAM_REDIRECT | false | Location não seguido |
| Timeout total | UPSTREAM_TIMEOUT | true | Fetch abortado |
| Rede/TLS/DNS | UPSTREAM_UNAVAILABLE | true | Sem corpo remoto |
| HTTP 429 ou 5xx | UPSTREAM_HTTP_ERROR | true | Erro de origem |
| Outros status diferentes de 200 | UPSTREAM_HTTP_ERROR | false | Inclusive 404 de arquivo ainda listado |
| Corpo acima do limite | UPSTREAM_TOO_LARGE | false | Stream cancelado |
| Hash ou size divergente | INTEGRITY_MISMATCH | true | Invalidar snapshot afetado |
| Texto com UTF-8 inválido | CONTENT_ENCODING_INVALID | false | Sem texto substituído |
| Exceção inesperada | INTERNAL_ERROR | false | Sem stack no resultado |

Mensagens curtas em português identificam a categoria; o código é o contrato estável. Não retornar HTML da origem, corpo parcial, credenciais ou stack. Nenhum retry automático neste MVP. Falha de conexão do cliente cancela recursos da requisição; não deve cancelar a carga compartilhada necessária a outros clientes.

## Cache e consistência

Cache apenas do índice, com TTL padrão 300 s. Arquivos não são retidos entre chamadas. Leitura de conteúdo captura uma referência imutável de snapshot e usa seus metadados até concluir.

| Estado | Evento | Próximo estado / resultado |
| --- | --- | --- |
| Empty ou Expired | Primeira consulta | Loading; criar promise compartilhada |
| Loading | Consulta concorrente | Aguardar mesma promise |
| Loading | Corpo validado | Fresh; substituir snapshot atomicamente |
| Loading | Erro | Empty ou Expired inutilizável; limpar promise em finally |
| Fresh | Idade menor que TTL | Reutilizar |
| Fresh | Idade igual/maior que TTL | Expired; renovar na próxima consulta |
| Qualquer | Hash/size diverge para snapshot corrente | Invalidar corrente |
| Fresh novo | Hash diverge em chamada com snapshot antigo | Preservar novo snapshot |

Não servir stale após falha. TTL zero permite coalescer chamadas em andamento, mas não retém snapshot para a próxima chamada. A versão muda quando os bytes do índice mudam, inclusive formatação. Durante publicação não atômica do portal pode haver erro transitório de integridade; a próxima chamada recarrega o índice. Não mascarar isso juntando versões.

## Configuração

Variáveis desconhecidas do ambiente são ignoradas. Valores reconhecidos inválidos falham antes do listen.

| Variável | Default | Validação |
| --- | --- | --- |
| HOST | 127.0.0.1 fora do container; Docker define 0.0.0.0 | Apenas 127.0.0.1 ou 0.0.0.0 |
| PORT | 3000 | Inteiro decimal 1..65535 |
| CATALOG_BASE_URL | https://tdd-erp.teksystem.com.br | Origem sem credenciais/query/fragmento, raiz |
| CATALOG_ALLOW_HTTP | false | Literal true ou false |
| CATALOG_CACHE_TTL_SECONDS | 300 | Inteiro 0..3600 |
| UPSTREAM_TIMEOUT_MS | 10000 | Inteiro 100..60000 |
| ALLOWED_ORIGINS | lista vazia | Lista separada por vírgula de origens HTTP(S) exatas, sem wildcard ou null |

Origin ausente é permitido a clientes nativos. Origin presente precisa estar na lista. Habilitar cabeçalhos CORS apenas para origem permitida; preflight validado não chama o catálogo. Preservar proteção Host/DNS rebinding do middleware oficial; configuração local aceita localhost, 127.0.0.1 e loopback IPv6. Testes HTTP utilizam Host de loopback. Hosts remotos exigirão configuração em evolução de deploy.

O corpo de requisição MCP tem limite 64 KiB e excedê-lo retorna HTTP 413. GET /health é liveness, responde {"status":"ok","version":"0.1.0"} inicialmente. Version deriva do package do serviço. Não usar health como readiness do catálogo ou evidência de conexão MCP.

MCP delega negociação e compatibilidade ao SDK fixado. Testar cliente oficial da mesma linha. Não prometer suporte universal a clientes legados ou IDEs ainda não exercitados.

## Operação e logs

Criar servidor/transporte por requisição de acordo com o padrão stateless do SDK. Preferir respostas JSON. GET/DELETE /mcp sem suporte retornam 405, conforme o transporte escolhido; OPTIONS só para preflight permitido. Outras rotas retornam 404. Encerrar transporte após a resposta ou fechamento da conexão.

Bootstrap não baixa catálogo. SIGINT/SIGTERM fecha listener, cancela fetches pendentes e encerra conexões no orçamento de 10 s. O timer de desligamento não mantém processo vivo após fechamento normal. Log JSON de chamadas inclui timestamp UTC, level, tool, durationMs e outcome (ok ou código de erro). Não incluir conteúdo, argumentos completos, query ou stack. Logs de startup/shutdown não precisam do campo tool.

## Docker

T9 criará Dockerfile multi-stage com base Node 24 slim fixada por versão/digest disponível no momento da implementação, build TypeScript e dependências de produção. Usar npm ci; imagem final contém dist, package metadata e dependências runtime. USER node; CMD exec-form node dist/index.js; HOST=0.0.0.0; porta 3000. Sem checkout montado, shell wrapper de inicialização ou download do catálogo durante build.

.dockerignore exclui .git, .specs, node_modules, dist local, testes, evidências e arquivos .env. A imagem final não contém fixtures, cliente de teste nem devDependencies. HEALTHCHECK consulta /health usando Node, sem instalar curl. Sem Compose obrigatório.

Comandos alvo, ainda não executáveis nesta etapa documental:
```text
docker build -t mcp-tdd-erp4g:dev .
docker run --rm --name mcp-tdd-erp4g -p 127.0.0.1:3000:3000 mcp-tdd-erp4g:dev
npm run smoke -- --url http://127.0.0.1:3000/mcp --mode live
```

O primeiro teste do container usará fixture HTTP controlada acessível pela rede Docker, com CATALOG_ALLOW_HTTP=true. O modo live consulta o portal e registra versão/hashes observados sem fixar os seis nomes ou seus hashes no teste.

## Risks & Concerns

| Concern | Evidência | Impacto | Mitigação |
| --- | --- | --- | --- |
| Índice e arquivos publicados em caminhos mutáveis | research.md; catálogo remoto observado | Divergência temporária de versão | Snapshot por chamada, falha de hash e recarga posterior |
| Índice sem versão própria | research.md; estrutura upstream | Confusão com contentVersion documental | catalogVersion calculado e explicitamente distinto |
| SDK v1 e v2 coexistem | research.md; docs e registry | Imports incompatíveis | Fixar família v2 e validar com cliente real |
| Base sem testes/código | Repositório vazio na inspeção inicial | Não há padrões existentes para inferir | Matriz proposta, critérios e fixtures antes do runtime |
| Sem autenticação nesta entrega | Escopo local | Não adequado a exposição pública automática | Comando loopback e deploy como trabalho separado |
| HTTPS e hash não são assinatura | Manifesto e arquivos na mesma origem | Não detecta comprometimento integral da origem | Confiar na origem configurada; não declarar autenticidade criptográfica independente |

## Tech Decisions

| Decisão | Escolha | Motivo |
| --- | --- | --- |
| Falha na renovação | Não servir snapshot vencido | Proveniência e comportamento previsível |
| Cache de arquivos | Não manter no MVP | Limita memória e dispensa invalidação adicional |
| Binários | Conferir e retornar referência | Suporta catálogo completo sem base64 no contexto |
| Resultado estruturado e texto | Ambos com envelope equivalente | Agentes e clientes podem consumir qualquer representação |
| Testes de conexão | SDK real sobre HTTP | health isolado não prova protocolo |
