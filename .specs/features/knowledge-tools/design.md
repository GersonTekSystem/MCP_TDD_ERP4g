# Knowledge tools: design

Status: desenho implementado em T1..T12 e verificado independentemente com PASS em validation.md. Limites dos clientes opcionais/UI visual registrados no relatório. Spec: [spec.md](spec.md).
Contratos de atalhos e adaptadores: [commands.md](commands.md).

## Architecture Overview

O processo mantém dois repositórios independentes: skills e knowledge. Knowledge carrega um corpus limitado, verifica o hash agregado e atende as três tools a partir de uma referência imutável. Nenhum modelo roda dentro do MCP.

```mermaid
flowchart LR
    H[Harness] --> P[Prompts MCP ou adaptador local]
    P --> H
    H --> T[Sete tools MCP]
    T --> S[SkillsService existente]
    T --> K[KnowledgeService]
    S --> C[Catálogo de skills]
    K --> R[KnowledgeRepository em memória]
    R --> I[knowledge/index.json]
    R --> M[knowledge/markdown por path]
```

### Alternativas consideradas

| Abordagem | Vantagem | Custo/limite | Decisão |
| --- | --- | --- | --- |
| Índice e corpus de Markdown validado | Busca no corpo e coerência verificável com versão; sem novo serviço | Primeira chamada baixa todo o corpus limitado | Adotada |
| Metadados e download sob demanda | Menos tráfego inicial | Não pesquisa texto completo; hash individual ausente impede comprovar versão do documento | Não atende ao contrato escolhido |
| Parsing de llms.txt | Uma leitura agrega conteúdo | Remove frontmatter e possui delimitadores textuais ambíguos; não recompõe contentVersion | Mantido como exportação externa, fora do runtime |

A escolha do corpus foi informada pelo gerador real: 61 documentos e aproximadamente 430 KB no artefato local consultado. Não é promessa de latência da origem remota. A primeira consulta tem custo maior; chamadas com cache quente não baixam documentos.

## Emenda constitucional planejada

T1 alterará `CONSTITUTION.md` antes de código funcional. A revisão final detectou `origin/master` 19 commits adiante, já com constituição 1.1.0 e AD-002 de deploy interno. Após reconciliar essa base, usar versão documental 1.2.0 e AD-003, ou o próximo número livre se houver nova evolução:

- Missão: disponibilizar skills **e conhecimento publicado** por consultas remotas.
- Princípio 2: descrever quatro tools como escopo histórico do MVP; permitir as sete tools, sete prompts e exportações de adaptadores desta feature.
- Princípio 4: distinguir `catalogVersion` de `contentVersion`.
- Princípio 6: skills continuam com verificação por arquivo; knowledge verifica corpus agregado normalizado. Hash não é assinatura independente.
- Permitir wrappers gerados de comandos de harness, sem copiar autoria das skills TDD ou instalar automaticamente no host.
- Status: MVP verificado; evolução knowledge em implementação até sua própria verificação.

Não reescrever spec/validation históricas do MVP para fingir que tinham sete tools. Registrar a próxima AD livre em STATE somente na implementação, documentando propriedade do conteúdo no portal e isolamento entre versões. Preservar integralmente AD-002, a emenda de deploy interno, Jenkinsfile e ALLOWED_HOSTS; esta feature não altera nem aciona deploy. Esta rodada não altera a constituição vigente.

## Code Reuse Analysis

| Componente | Reuso |
| --- | --- |
| `src/catalog/fetch.ts` | Transporte limitado; aceitar `signal?: AbortSignal` e `onBytes?: (count: number) => void` como opções aditivas |
| `src/catalog/repository.ts` | Padrão de snapshot e single-flight, sem extrair framework genérico |
| `src/config.ts` | Usar catalogBaseUrl, catalogCacheTtlMs, upstreamTimeoutMs existentes |
| `src/mcp/server.ts` | result, handler, logger, annotations; novos schemas separados |
| `src/http/app.ts` | Mesma rota, Origin e shutdown; injetar KnowledgeService |
| `scripts/smoke.mjs` | SDK Client real, envelopes e encerramento |

## Components

| Local proposto | Responsabilidade e interface |
| --- | --- |
| `src/knowledge/schema.ts` | parseKnowledgeIndex(bytes); validar paths/metadados/limites; exportar tipos |
| `src/knowledge/repository.ts` | getSnapshot(): Promise de snapshot completo e imutável; clock injetável para testes |
| `src/knowledge/service.ts` | searchKnowledge(input), getDocument(input), getContext(input); sem I/O fora do repositório |
| `src/mcp/command-catalog.ts` | Descritores canônicos de sete comandos, schemas, ordem de argumentos e instruções base |
| `src/mcp/prompts.ts` | Registrar prompts usando catálogo e gerar mensagens puras |
| `src/mcp/server.ts` | Registrar tools e prompts; compor envelope e logging |
| `src/index.ts`, `src/http/app.ts` | Uma instância compartilhada de KnowledgeRepository por processo |
| `scripts/export-commands.mjs` | Adaptadores reprodutíveis conforme commands.md |

Os locais são propostos, não autorização para abstrações adicionais. O serviço pode permanecer em um único arquivo com três operações coesas.

## Data Models

Índice aceito: objeto com `contentVersion` de 64 caracteres hexadecimais minúsculos e `documents` com 0..1000 entradas. Cada entrada exige:

- `path`: relativo, 1..240 caracteres, segmentos ASCII `[A-Za-z0-9._-]+`, extensão `.md` minúscula; sem segmento vazio, `.` ou `..`; sem barra inicial, barra invertida, `%`, `:`, `?`, `#` ou URL absoluta.
- `title`: texto não vazio, até 500 caracteres; `description`: texto até 4000; `state`: texto até 80 (inclusive vazio, como permite o gerador).
- `navigation`: objeto com `grupo` não vazio até 100; outros campos são preservados como metadados opacos, sem executar ou interpretar URLs.
- `hidden`: boolean; `headings`: array de no máximo 200 textos, cada um até 500 caracteres.
- Não aceitar paths duplicados. Campos adicionais do índice não mudam o comportamento; podem ser ignorados. Campos obrigatórios ausentes/tipos incorretos invalidam o índice.

Nunca ordenar `documents` antes da verificação. URLs são construídas internamente como `/knowledge/markdown/` + path seguro e conferidas contra a origem administrativa.

Snapshot interno:

```typescript
interface KnowledgeSnapshot {
  contentVersion: string;
  fetchedAt: string; // instante de conclusão da carga validada
  expiresAt: number;
  documents: readonly KnowledgeDocument[]; // ordem do índice
}
interface KnowledgeDocument {
  path: string;
  title: string;
  description: string;
  state: string;
  group: string;
  headings: readonly string[];
  hidden: boolean;
  content: string; // UTF-8 estrito, somente CRLF -> LF
  contentBytes: number;
  sha256: string; // digest do conteúdo normalizado completo
  sourceUrl: string;
}
```

`sha256` individual é calculado localmente. A validação de origem ocorre pelo digest agregado, não por um hash individual publicado que não existe.

## Carga, limites e ciclo de vida

1. A primeira tool knowledge pede snapshot. Startup, health, tools/list e prompts não carregam corpus.
2. No máximo uma carga em andamento por processo. A mesma Promise atende consumidores concorrentes. Cada request retém uma única referência até concluir.
3. Baixar `/knowledge/index.json` com limite de 2097152 bytes. Validar antes dos documentos.
4. Baixar todos os paths, inclusive hidden, com no máximo quatro requisições simultâneas e 2097152 bytes por documento. Máximo de 16777216 bytes somados dos corpos recebidos; `onBytes` conta cada chunk antes de retê-lo, incrementando o contador compartilhado de forma síncrona e lançando UPSTREAM_TOO_LARGE ao ultrapassar o limite. O índice tem limite separado e não entra nessa soma. O limite é do payload, não promessa de RSS do Node. Limitar também a concatenação por streaming de hash para não duplicar o corpus inteiro.
5. Prazo total de 30000 ms para índice + documentos + verificação. Cada fetch mantém timeout `upstreamTimeoutMs`. O primeiro limite atingido vence. O controlador da carga aborta fetches em andamento em falha/timeout e não inicia novos; limpar timer/listeners no finally. Resolver rejeição somente após acomodar rejeições das leituras canceladas, sem unhandled rejection.
6. UTF-8 fatal, preservando BOM como dado se presente; não remover frontmatter, espaços, LF final ou CR isolado. Converter somente CRLF para LF. Corpus normalizado: `documents.map(d => d.path + '\n' + d.content).join('\n')`. SHA-256 UTF-8 deve igualar `contentVersion`. Para zero documentos, digest de string vazia.
7. Divergência retorna KNOWLEDGE_INTEGRITY_MISMATCH. Não publicar nada novo. Um corpus antigo já entregue a outra request pode terminar com sua versão; não misturar referências.
8. Publicar snapshot inteiro e calcular expiresAt = instante de publicação + `catalogCacheTtlMs`. Compartilhar apenas a configuração do TTL, nunca o cache de skills.
9. Cache válido usa `now < expiresAt`. TTL zero permite compartilhamento de carga em andamento, mas a próxima chamada após conclusão recarrega. Na expiração, recarregar todo o corpus, mesmo que o índice declare a mesma versão; primeira versão privilegia correção sobre otimização condicional.
10. Falha de renovação não atende com stale. Limpar Promise pendente por identidade; liberar snapshot expirado quando não houver referências em uso. Nenhum retry automático. A próxima chamada pode iniciar nova carga.

O cancelamento externo de fetchBytes é aditivo. Para chamadas antigas sem signal, preservar os erros e comportamento atuais. Abort externo é erro retryable; o repositório mantém como erro principal a primeira causa da carga, sem substituí-la por cancelamentos secundários.

## Contratos das tools

Todos os inputs são objetos strict. Comprimentos de strings de entrada usam a unidade do Zod/JavaScript (UTF-16); offsets de conteúdo usam **pontos de código Unicode** e orçamento usa **bytes UTF-8**. Explicar essa diferença no README.

| Tool | Argumentos |
| --- | --- |
| `search_knowledge` | query obrigatória 1..200 após trim e com ao menos um token; group opcional 1..100; state opcional 0..80; limit inteiro 1..50 default 10; offset inteiro seguro >=0 default 0; expectedContentVersion opcional SHA-256 |
| `get_knowledge_document` | path seguro obrigatório; offset inteiro seguro >=0 default 0; maxBytes inteiro 1024..65536 default 16384; expectedContentVersion opcional |
| `get_knowledge_context` | paths array obrigatório 1..10 antes de deduplicar, cada path seguro; maxBytes inteiro 1024..65536 default 24576; expectedContentVersion opcional |

Campos opcionais não são null. Valores numéricos string não são coerção válida em tools. O adaptador de prompts faz a conversão explícita antes de validar com o schema canônico. Versão esperada é comparada **depois** de obter snapshot, antes de resolver paths/pesquisar. Não conservar histórico para satisfazer versões antigas.

### Envelope comum

```json
{
  "ok": true,
  "sourceUrl": "https://docs.example/knowledge/index.json",
  "contentVersion": "<sha256 do corpus publicado>",
  "knowledgeFetchedAt": "<ISO UTC>",
  "integrity": "corpus-sha256",
  "data": {}
}
```

`sourceUrl` é o índice para busca/contexto e o Markdown para leitura individual. Cada documento retornado contém sua própria sourceUrl. Não incluir catalogVersion nas novas tools nem contentVersion nas antigas. `content[0].text` contém JSON igual ao structuredContent. Output schema contempla sucesso e falha. Annotations iguais às atuais, somente leitura.

Falha de domínio: `{ok:false,error:{code,message,retryable}}`, `isError:true`. Erro de validação do SDK pode ter seu formato protocolar próprio; testar rejeição e ausência de acesso ao repositório, sem exigir envelope customizado nesse caso.

### search_knowledge

Normalização para comparação: Unicode NFD, remover marcas combinantes, lowercase, extrair sequências `[a-z0-9]+`. Query com tokens duplicados é deduplicada em ordem; query sem tokens é input inválido. Não há stemming, sinônimos, regex do usuário ou stop words.

Um documento corresponde se **todos** os tokens da query estiverem presentes, por igualdade de token, na união de seus campos. Pontuação por token único, uma vez por campo que o contém: title=5, headings=3 (união de todos), description=2, path=1, content=1. Repetição no corpo não aumenta score. Ordenar score decrescente; empate por path em ordem ordinal ASCII, sem localeCompare. Filtros group/state são igualdade exata e case-sensitive nos metadados; filtro sem correspondência retorna vazio. Hidden sempre excluído.

`data = {results:[{path,title,description,group,state,headings,sourceUrl,score,excerpt}],total,limit,offset,nextOffset}`. Excerpt: primeira linha não vazia do conteúdo normalizado que contenha ao menos um token consultado; se nenhuma, primeira linha não vazia; se arquivo vazio, string vazia. Cortar prefixo em 200 pontos de código, sem ellipsis. Metadados permanecem no texto original. Offset >= total retorna results=[] e nextOffset=null; caso contrário nextOffset é offset + results.length se ainda houver resultados, senão null. Não retornar corpo completo na busca.

### get_knowledge_document

Buscar por path exato no snapshot. Não usar argumento do cliente diretamente em fetch. Offset é índice no array conceitual de pontos de código do conteúdo normalizado. Retornar o maior prefixo do sufixo a partir de offset que caiba em maxBytes UTF-8. Não quebrar emoji/caractere multibyte. Não há expansão de links/includes.

`data = {path,title,sourceUrl,content,sha256,totalBytes,returnedBytes,offset,nextOffset,truncated}`. totalBytes/sha256 descrevem o documento normalizado **completo**; returnedBytes descreve o trecho. nextOffset = offset + número de pontos de código retornados se restar conteúdo; senão null. truncated equivale a nextOffset != null. Offset no fim ou além dele retorna content vazio, returnedBytes=0, nextOffset=null, truncated=false, preservando offset solicitado. Documento de zero bytes é válido.

### get_knowledge_context

Deduplicar paths pela primeira ocorrência e validar existência/hidden de **todos** antes de selecionar conteúdo. Mesma referência de snapshot para tudo. Usar a ordem do cliente, não o score da busca.

Começar com budget=maxBytes. Para cada documento não vazio: incluir inteiro se couber; caso contrário incluir seu maior prefixo UTF-8 válido que couber. Se não couber sequer o primeiro ponto de código, registrar path em omittedPaths. Após um prefixo parcial, continuar a ordem usando o saldo residual; não adicionar campos content vazios para documentos não vazios. Documentos realmente vazios são incluídos com zero bytes. Todos os paths únicos aparecem exatamente uma vez em documents ou omittedPaths.

`data = {documents:[{path,title,sourceUrl,content,sha256,totalBytes,returnedBytes,nextOffset,truncated}],omittedPaths,maxBytes,usedBytes,truncated}`. Cada item começa no offset zero; nextOffset e hash seguem a leitura individual. usedBytes é a soma de bytes dos campos content; não inclui metadados, JSON, Markdown sintético ou duplicação da representação text/structuredContent. truncated global é true quando há item parcial ou omittedPaths. O orçamento não é contagem de tokens nem limite do JSON total. Para continuar item parcial, chamar get_knowledge_document com nextOffset e expectedContentVersion retornados.

## Error Handling Strategy

| Erro | retryable | Situação |
| --- | --- | --- |
| KNOWLEDGE_INDEX_INVALID | false | JSON/schema/path/duplicação inválidos |
| CONTENT_ENCODING_INVALID | false | Bytes não são UTF-8 válido |
| KNOWLEDGE_INTEGRITY_MISMATCH | true | Corpus difere do digest do índice; possível deploy em andamento |
| KNOWLEDGE_VERSION_MISMATCH | true | Versão esperada difere; refazer busca conscientemente |
| DOCUMENT_NOT_FOUND | false | Path válido ausente ou hidden |
| UPSTREAM_TOO_LARGE | false | Limites de payload |
| UPSTREAM_TIMEOUT | true | Timeout por fetch ou prazo total |
| UPSTREAM_UNAVAILABLE | true | Falha de rede/cancelamento externo genérico |
| UPSTREAM_REDIRECT | false | Qualquer 3xx |
| UPSTREAM_HTTP_ERROR | Somente 429/5xx | Status diferente de 200 |
| INTERNAL_ERROR | false | Falha não classificada, sem detalhes internos na resposta |

Messages devem ser curtas em português, sem body upstream, query, paths do host ou stack. Reaproveitar logs existentes. O estado da outra família de ferramentas não deve ser invalidado por erro knowledge.

## Risks & Concerns

| Concern | Local | Impacto | Mitigação |
| --- | --- | --- | --- |
| Cadastro de tools acoplado a quatro respostas | src/mcp/server.ts:37; scripts/smoke.mjs:8 | Regressão dos clientes/testes | Evolução explícita de cardinalidade; contratos antigos preservados |
| Factory por request | src/http/app.ts:44 | Corpus recarregado por chamada | Repositório único no composition root |
| Frontmatter e CRLF influenciam hash | Gerador do portal:33 | Falso mismatch | Fixture independente com CRLF, LF, espaços e frontmatter |
| Carga completa depende do documento mais lento | Novo repositório | Latência/falha no cold start | Prazo total, quatro fetches, limites e cache; documentar custo |
| Versões locais e publicadas diferentes | research.md | Teste falso contra checkout | Fixture controlada e smoke remoto separado |
| SDK não fornece slash UI universal | commands.md | Prometer atalho inexistente | Catálogo canônico + adaptadores e matriz por harness |
| Skill do portal não conhece as tools novas | consultar-docs-tdd atual | Agente pode continuar usando HTTP externo | Descrições e wrappers direcionam ao MCP; atualização de autoria no portal fica para outra feature |
| Remoto avançou durante planejamento | origin/master em 9614c34, 19 commits além da base local | Colisão de AD/versão e regressão de allowedHosts | Reconciliar antes de T1; preservar governança/deploy e recontar baseline de testes |

## Tech Decisions

Uma origem e configurações existentes; nenhuma dependência nova prevista. Limites são constantes do módulo knowledge nesta iteração. O índice remoto é a autoridade para metadados; digest agregado verifica os documentos, não autentica o editor. Busca lexical é determinística e deliberadamente não semântica. As abstrações se limitam ao repositório, serviço, catálogo de comandos e adaptadores necessários.
