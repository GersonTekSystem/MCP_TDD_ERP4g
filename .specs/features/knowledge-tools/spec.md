# Knowledge tools e atalhos MCP Specification

Status: Verified. Verificação independente PASS em 2026-11-27: 38/38 critérios e sensor 5/5. Runtime de Claude Code/Antigravity permanece não verificado; OpenCode comprovado pela engine de comandos, sem observação visual da UI. Relatório: [validation.md](validation.md).
Complexidade TLC: Large, por envolver recuperação HTTP, snapshot, busca, protocolo e adaptadores para quatro harnesses.
Contrato detalhado: [design.md](design.md). Execução: [tasks.md](tasks.md).

## Problem Statement

O MCP fornece skills e AGENTS.md, mas o harness depende de outra ferramenta HTTP para ler a arquitetura do TDD ERP. As tools atuais também não aparecem automaticamente como atalhos de chat. Esta feature entrega recuperação documental pelo próprio MCP e prompts explícitos para descoberta de comandos pelos clientes compatíveis.

## Goals

- [x] Consultar arquitetura, units, guias e casos somente com as tools deste MCP.
- [x] Retornar documentos de um corpus validado contra o contentVersion publicado.
- [x] Limitar carga HTTP, memória de conteúdo e tamanho de resposta.
- [x] Disponibilizar sete prompts associados às sete tools e documentar os atalhos reais de cada harness.
- [x] Preservar as quatro tools existentes e os dois arquivos de testes.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Push e publicação externa nesta entrega | Implementação autorizada localmente; sem autorização de push/deploy |
| Banco vetorial, embeddings, LangChain ou LLM no servidor | Busca lexical atende ao corpus atual |
| Tool para devolver llms.txt inteiro | Documentos e contexto com limites evitam resposta agregada indiscriminada |
| Alterar o portal ou seu gerador | O contrato já permite recompor o hash do corpus |
| Novas branches, worktrees de implementação, pipelines e deploy | Manter o local atual e a entrega Docker existente |
| Instalação automática de skills/prompts no host | Adaptadores gerados ficam no repositório; configuração do consumidor é explícita |
| Autenticação nova, múltiplas origens e ACL documental | Preservar a fronteira local atual |
| Slash commands universais garantidos por MCP | A UI e o namespace pertencem ao harness |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Escopo desta rodada | Implementação local T1..T12, mesma branch/local; SDD original preservada como histórico em context.md/research.md | Autorização posterior ao planejamento | Sim |
| Novas tools | search_knowledge, get_knowledge_document, get_knowledge_context | Proposta anterior adotada pelo pedido | Sim |
| Atalhos | Catálogo único, sete prompts MCP e adaptadores OpenCode/Codex/Claude Code/Antigravity | Usuário pediu portabilidade ou declarações redundantes | Escopo sim; mecanismo proposto |
| Pesquisa textual | Tokens em título, headings, descrição, caminho e Markdown | Cobrir conteúdo além dos metadados | Premissa técnica |
| Coerência | Corpus completo normalizado e hash agregado | Evitar atribuir versão do índice a conteúdo de outro deploy | Premissa técnica |
| Fonte | Mesma CATALOG_BASE_URL do catálogo de skills | Uma origem administrativa já existe | Premissa técnica |
| Falha/renovação | Sem stale fallback ou retry automático; nova chamada pode repetir | Tornar falhas visíveis e limitar tráfego | Premissa técnica |
| Ocultos | Excluir respostas e incluir na validação do hash | Compatível com gerador; não é autorização | Premissa técnica |
| Limite de contexto | Bytes UTF-8, não tokens | Independente do tokenizer/modelo do harness | Premissa técnica |
| Precisão da LLM | Capacidade e formato dos pesos, incluindo FP8/INT4 | Esclarecimento explícito do usuário | Sim |
| Aprovação/push | Aprovação de implementação permite commits locais; push precisa de instrução nova | Push anterior pertenceu ao MVP já entregue | Premissa de escopo |

**Open questions:** none — escolhas não discutidas estão registradas como premissas, sem simular aprovação individual.

## User Stories

### P1: Recuperar um corpus documental identificável

**User Story**: Como agente, quero consultar conteúdo com procedência e versão para citar contratos reais do TDD.

**Acceptance Criteria**:
1. WHEN tools/list for chamado THEN o servidor SHALL listar exatamente as quatro tools existentes e as três novas definidas neste documento. (KNW-01)
2. WHEN uma tool de skills for chamada THEN o servidor SHALL preservar seu contrato de entrada, sucesso, erro e integridade do MVP. (KNW-02)
3. WHEN o índice knowledge for carregado THEN o servidor SHALL validar o schema e os limites descritos em design.md antes de baixar documentos. (KNW-03)
4. IF um path tiver formato inseguro, duplicação ou destino fora do prefixo documental THEN o servidor SHALL rejeitar o índice inteiro com KNOWLEDGE_INDEX_INVALID. (KNW-04)
5. WHEN a origem for consultada THEN o servidor SHALL usar somente a origem configurada, recusar redirects e aplicar o timeout HTTP existente. (KNW-05)
6. IF índice, documento ou corpus ultrapassar os limites em bytes de design.md THEN o servidor SHALL abortar a carga com UPSTREAM_TOO_LARGE. (KNW-06)
7. WHEN todos os documentos forem carregados THEN o servidor SHALL publicar o snapshot somente se o SHA-256 agregado normalizado coincidir com contentVersion. (KNW-07)
8. WHILE uma carga estiver em andamento THEN o repositório SHALL compartilhar a mesma carga entre chamadas concorrentes. (KNW-08)
9. WHEN o TTL expirar THEN a próxima chamada SHALL renovar o snapshot de forma atômica conforme design.md. (KNW-09)
10. IF uma carga falhar THEN o servidor SHALL responder com erro sem devolver corpus parcial nem snapshot expirado. (KNW-10)
11. IF expectedContentVersion divergir do snapshot obtido THEN a tool SHALL retornar KNOWLEDGE_VERSION_MISMATCH sem dados documentais. (KNW-11)
12. WHEN uma tool knowledge retornar sucesso THEN sua resposta SHALL conter o envelope documental de design.md, com versões de knowledge separadas das versões de skills. (KNW-12)

**Independent Test**: Origem HTTP controlada, corpus com CRLF e LF, hash esperado independente, duas chamadas simultâneas e renovação que troca conteúdo/versão.

### P1: Localizar e ler conhecimento

**User Story**: Como agente, quero buscar contratos e recuperar o documento encontrado sem uma ferramenta HTTP externa.

**Acceptance Criteria**:
1. WHEN search_knowledge receber query válida THEN a tool SHALL usar a normalização, conjunção de tokens e pontuação exatas definidas em design.md. (KNW-13)
2. WHEN search_knowledge receber filtros THEN a tool SHALL aplicar grupo/state exatos e excluir documentos hidden antes da paginação. (KNW-14)
3. WHEN search_knowledge retornar resultados THEN a tool SHALL ordenar por score decrescente e path crescente e devolver total, limit, offset e nextOffset. (KNW-15)
4. WHEN search_knowledge retornar um documento THEN a tool SHALL incluir metadados, sourceUrl e excerpt limitado a 200 pontos de código conforme design.md. (KNW-16)
5. WHEN get_knowledge_document receber path existente THEN a tool SHALL devolver o trecho paginado por offset e maxBytes sem cortar caracteres UTF-8, com continuação explícita. (KNW-17)
6. IF o documento não estiver no índice ou estiver hidden THEN a tool SHALL retornar DOCUMENT_NOT_FOUND sem buscar uma URL derivada desse argumento. (KNW-18)

**Independent Test**: Busca controlada prova título, corpo, acentos, múltiplos termos, desempate, filtros e paginação; leitura reproduz um Markdown grande por páginas.

### P1: Montar contexto limitado

**User Story**: Como agente, quero obter um conjunto de documentos selecionados em uma chamada para trabalhar dentro do orçamento de contexto.

**Acceptance Criteria**:
1. WHEN get_knowledge_context receber paths válidos THEN a tool SHALL manter a ordem solicitada removendo duplicados pela primeira ocorrência. (KNW-19)
2. WHEN o orçamento maxBytes for insuficiente THEN a tool SHALL aplicar o algoritmo de prefixos de design.md e informar omittedPaths e truncated sem exceder o orçamento de conteúdo. (KNW-20)
3. IF algum path único solicitado for inexistente ou hidden THEN get_knowledge_context SHALL falhar integralmente com DOCUMENT_NOT_FOUND. (KNW-21)
4. IF argumentos de uma nova tool violarem seu schema THEN o SDK SHALL recusar a chamada antes de acessar o repositório. (KNW-22)

**Independent Test**: Contexto de dois documentos com acentos e emoji prova ordem, deduplicação, bytes, prefixo e atomicidade de erro.

### P1: Acionar ferramentas por atalhos

**User Story**: Como usuário do harness, quero descobrir e acionar um atalho associado a cada tool.

**Acceptance Criteria**:
1. WHEN prompts/list for chamado THEN o MCP SHALL expor exatamente sete prompts com os mesmos nomes das sete tools e argumentos descritos no design. (KNW-23)
2. WHEN prompts/get receber argumentos válidos THEN o MCP SHALL devolver uma mensagem user que identifica a tool, seus argumentos tipados e a necessidade de uma chamada MCP real. (KNW-24)
3. WHEN prompts/list ou prompts/get for chamado THEN o servidor SHALL produzir o resultado sem acesso HTTP ao catálogo/documentação e sem executar a tool. (KNW-25)
4. WHEN o exemplo OpenCode for seguido em cliente com suporte a MCP Prompts THEN os atalhos SHALL ser descobertos com o prefixo da chave do servidor, incluindo /tdd-erp:list_skills quando a chave for tdd-erp. (KNW-26)
5. WHEN os adaptadores Codex forem entregues THEN eles SHALL oferecer sete skills $tdd-erp-NOME e templates de compatibilidade /prompts:tdd-erp-NOME, identificando a depreciação e a instalação explícita. (KNW-27)
6. WHEN os comandos forem declarados THEN o projeto SHALL manter um catálogo canônico dos sete IDs, schemas e tools alvo para gerar todas as representações. (KNW-36)
7. WHEN commands:export for executado THEN o projeto SHALL gerar deterministicamente os adaptadores OpenCode, Codex, Claude Code, Antigravity e portable especificados em commands.md, sem alterar configurações externas. (KNW-37)
8. IF algum artefato exportado divergir do catálogo ou estiver ausente THEN commands:check SHALL encerrar com código 1 sem escrever arquivos. (KNW-38)

**Independent Test**: Cliente oficial lista/preenche todos os prompts sem leituras upstream; UAT verifica descoberta no OpenCode e chamada real da tool a partir do atalho, não apenas texto gerado.

### P1: Operar e verificar a evolução

**User Story**: Como mantenedor, quero entregar a evolução no Docker existente sem perder cobertura do MVP.

**Acceptance Criteria**:
1. WHEN uma tool knowledge terminar THEN o logger SHALL registrar nome, duração e outcome sem registrar corpo documental, query ou argumentos. (KNW-28)
2. IF a origem knowledge estiver inválida ou indisponível THEN as tools de skills SHALL continuar usando seu repositório independente e /health SHALL continuar sem acessar a origem. (KNW-29)
3. WHEN os testes automatizados forem implementados THEN a suíte SHALL permanecer nos dois arquivos existentes com cobertura dos casos do test-plan.md. (KNW-30)
4. WHEN o smoke for executado THEN ele SHALL exigir sete tools, sete prompts e sucesso das consultas de skills e knowledge com versões verificadas dentro de cada família. (KNW-31)
5. WHEN a imagem Docker for reconstruída THEN o serviço SHALL atender o smoke real em http://127.0.0.1:3100/mcp usando o fluxo docker:rebuild existente. (KNW-32)
6. WHEN a feature for declarada concluída THEN a entrega SHALL conter evidência de chamadas reais das novas tools e acionamento dos atalhos no OpenCode e Codex conforme o test-plan. (KNW-33)
7. WHEN a implementação for iniciada THEN o projeto SHALL incorporar a emenda constitucional delimitada no design antes de alterar código funcional, preservando o registro histórico do MVP. (KNW-34)
8. WHEN uma carga de corpus atingir 30000 ms ou falhar em qualquer documento THEN o repositório SHALL cancelar as leituras restantes, liberar a carga pendente e permitir tentativa posterior. (KNW-35)

**Independent Test**: Gates locais, servidor HTTP fixture, smoke ao container e recibos dos harnesses; health isolado não basta.

## Edge Cases

Índice vazio válido; todos os documentos hidden; query sem token; termo só no corpo; CRLF vs LF; paths duplicados/encodados/traversal; documento UTF-8 inválido; offsets no fim/além do fim; emoji no limite de bytes; repetição de paths; zero bytes restantes; origem falha durante publicação; timeout com body aberto; TTL zero; chamadas concorrentes; espera por versão antiga; prompts opcionais recebidos como string vazia pelo OpenCode; argumento numérico malformado; ferramenta indisponível no harness. Resultados normativos em design.md e fixtures em test-plan.md.

## Implicit Requirements Sweep

| Dimension | Resolução |
| --- | --- |
| Input validation & bounds | KNW-03/04/06/17/20/22 |
| Failure / partial-failure states | KNW-07/10/11/21/35 |
| Idempotency / retry / duplicate handling | Somente leitura; KNW-08/19; nenhum retry automático |
| Auth boundaries & rate limits | Mesma origem e Origin atual; KNW-05; nova autenticação/rate limit N/A, serviço local inalterado |
| Concurrency / ordering | KNW-08/09/15/19/35 |
| Data lifecycle / expiry | KNW-09/10; somente memória, sem histórico persistido |
| Observability | KNW-12/28 |
| External-dependency failure | KNW-05/06/10/29/35 |
| State-transition integrity | Snapshot publicado somente após KNW-07; requests retêm sua referência |

## Requirement Traceability

| Requirement ID | Story | Tasks | Status |
| --- | --- | --- | --- |
| KNW-01 | Protocolo | T8 | Verified |
| KNW-02 | Compatibilidade | T8, T10 | Verified |
| KNW-03 | Índice | T2, T4 | Verified |
| KNW-04 | Paths | T2 | Verified |
| KNW-05 | HTTP | T3, T4 | Verified |
| KNW-06 | Limites | T3, T4 | Verified |
| KNW-07 | Integridade | T4 | Verified |
| KNW-08 | Concorrência | T4 | Verified |
| KNW-09 | TTL | T4 | Verified |
| KNW-10 | Falha | T4 | Verified |
| KNW-11 | Versão | T5, T6, T7 | Verified |
| KNW-12 | Proveniência | T5, T6, T7, T8 | Verified |
| KNW-13 | Busca | T5 | Verified |
| KNW-14 | Filtros | T5 | Verified |
| KNW-15 | Ordenação | T5 | Verified |
| KNW-16 | Excerpt | T5 | Verified |
| KNW-17 | Documento | T6 | Verified |
| KNW-18 | Ausência | T6 | Verified |
| KNW-19 | Ordem | T7 | Verified |
| KNW-20 | Orçamento | T7 | Verified |
| KNW-21 | Atomicidade | T7 | Verified |
| KNW-22 | Input | T8 | Verified |
| KNW-23 | Prompts | T9 | Verified |
| KNW-24 | Argumentos | T9 | Verified |
| KNW-25 | Prompts puros | T9 | Verified |
| KNW-26 | OpenCode | T11, T12 | Verified |
| KNW-27 | Codex | T11, T12 | Verified |
| KNW-28 | Logs | T8 | Verified |
| KNW-29 | Isolamento | T8 | Verified |
| KNW-30 | Suíte | T2, T3, T4, T5, T6, T7, T8, T9, T10 | Verified |
| KNW-31 | Smoke | T10 | Verified |
| KNW-32 | Docker | T12 | Verified |
| KNW-33 | Harnesses | T12 | Verified |
| KNW-34 | Governança | T1 | Verified |
| KNW-35 | Cancelamento | T3, T4 | Verified |
| KNW-36 | Catálogo de comandos | T9 | Verified |
| KNW-37 | Adaptadores | T11 | Verified |
| KNW-38 | Drift | T11 | Verified |

Coverage: 38 requisitos, 38 mapeados e Verified por evidência independente em validation.md, com os limites de runtime/UI ali registrados.

## Success Criteria

- [x] Todos os 38 requisitos atendidos e rastreados por evidência; runtime dos clientes ausentes identificado conforme commands.md.
- [x] Dois arquivos de testes; gates do projeto passam, sem exclusões para esconder regressões.
- [x] Smoke no Docker e UAT dos harnesses comprovam tool calls reais.
- [x] Verificador independente registra resultado e sensor de discriminação após implementação.
