# Knowledge tools: tarefas

Status: T1..T12 concluídas e verificadas independentemente. PASS em validation.md: 38/38 critérios, 39 testes e sensor 5/5. Clientes opcionais e UI visual mantêm os limites explícitos do relatório.

## Execution Protocol (MANDATORY -- do not skip)

Usar a skill **tlc-spec-driven**, ativada pelo catálogo do harness, e seguir Execute/Critical Rules. Localizar seu SKILL.md pela localização fornecida pelo ambiente. Se a skill estiver indisponível, informar o impedimento. Ler implement.md integralmente antes de implementar.

**Status**: Implementing; T1..T8 implemented locally, T9..T12 pending. **Design**: [design.md](design.md), [commands.md](commands.md). Executar apenas após nova instrução de implementação. Permanecer neste checkout e branch, sem worktree de implementação. Verificação pode usar cópias temporárias para o sensor.

Um commit atômico por tarefa após gate aprovado, incluindo atualização de tarefas/rastreabilidade. Não fazer push por herdar a autorização antiga de publicação do MVP. Testes acompanham o comportamento na própria tarefa. Não apagar nem enfraquecer regressões; cardinalidade 4 -> 7 é alteração de contrato autorizada por KNW-01, não relaxamento da checagem.

## Test Coverage Matrix

Proveniência: AGENTS.md, CONSTITUTION.md, package.json, tests/mcp-tools.test.ts, tests/core.integration.test.ts e restrição do usuário de dois arquivos. Testes são agregados por operação/risco, sem contagem artificial como meta.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Governança documental | none | Revisão e validadores SDD | .specs e CONSTITUTION.md | Gate Documental |
| Parser, transporte e repositório | integration | I1..I5, todos os limites/erros/races relevantes | tests/core.integration.test.ts | npm run test:integration |
| Serviço por operação | unit | U1..U3, entradas/saídas literais do contrato | tests/mcp-tools.test.ts | npm run test:unit |
| Adapter MCP e prompts | unit + integration | U4/U5/I6, SDK real e todas as tools individualmente | Os dois arquivos existentes | npm test |
| Smoke e exportador | integration | I7/I8, falhas materiais, contratos externos | tests/core.integration.test.ts | npm run test:integration |
| Docker, README e harnesses | operational | Container real, chamadas e matriz de clientes | Registro operacional da tarefa; validation.md só pelo verificador | Gate Operations |

## Gate Check Commands

Comandos existentes conferidos em package.json. commands:export/check são **novos comandos planejados para T11**, não disponíveis antes dessa tarefa.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Documental | T1 e artefatos SDD | validate_spec.py knowledge-tools; validate_tasks.py knowledge-tools; git diff --check |
| Quick | T5..T7 | npm run test:unit; npm run typecheck |
| Full | T2..T4 e T10 | npm test; npm run typecheck |
| Build | Fim de fase/T8/T9/T11/T12 | npm run lint; npm run format:check; npm run typecheck; npm test; npm run build |
| commands:check | A partir de T11 | npm run commands:check |
| Operations | T12 | npm run docker:rebuild; npm run smoke -- http://127.0.0.1:3100/mcp live; UAT do test-plan |

Invocar scripts TLC por seu diretório de skill, não por scripts/ deste repositório. O baseline tem 15 testes principais; registrar contagens por tarefa e preservar os cenários existentes. Adicionar somente grupos necessários do test-plan; número final depende das subvalidações.

## Execution Plan

Execução sequencial, dependência transitiva pela tarefa anterior. Fase 1 T1..T4: governança e corpus; fase 2 T5..T8: operações e protocolo; fase 3 T9..T12: comandos e entrega. Todos os requisitos estão mapeados em spec.md.

```text
T1 -> T2 -> T3 -> T4 -> T5 -> T6 -> T7 -> T8 -> T9 -> T10 -> T11 -> T12
```

São 12 tarefas em três fases coesas. Se o futuro pedido usar o prompt de implementação entregue, ele escolhe execução inline sequencial para evitar negociação de lotes. Verificador independente continua obrigatório ao final. Sem essa escolha explícita, seguir a oferta de delegação descrita pela skill para mais de oito tarefas.

## Task Breakdown

### Phase 1: Governança e corpus

### T1: Alinhar a constituição à evolução

**What**: Após reconciliar a base remota, atualizar missão, escopo histórico de quatro tools, nova família knowledge, prompts e wrappers conforme design. Esperados constituição 1.2.0 e AD-003, verificando o próximo número livre. Preservar AD-002, Jenkinsfile, ALLOWED_HOSTS e evidência histórica do MVP/deploy.

**Where**: `CONSTITUTION.md`

**Depends on**: None

**Reuses**: Governança atual e AD-001.

**Requirement**: KNW-34

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Emenda explícita revisada contra design, sem mudar comportamento ou declarar feature verificada.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: none — governança documental; matriz não exige teste automatizado.

**Gate**: Documental

**Commit**: `docs(spec): extend constitution for knowledge tools`

### T2: Definir o contrato knowledge

**What**: Criar parser, tipos, limites e schemas de inputs knowledge. Acrescentar os códigos de erro necessários em src/errors.ts como suporte ao contrato.

**Where**: `src/knowledge/schema.ts`

**Depends on**: T1

**Reuses**: Zod v4, ServiceError e convenções de paths.

**Requirement**: KNW-03, KNW-04, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Índice válido/zero documentos passam; duplicação, tipos inválidos e todos os paths inseguros falham antes de qualquer fetch documental.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: integration — I1 no arquivo core.integration.test.ts.

**Gate**: Full

**Commit**: `feat(knowledge): define document contracts`

### T3: Permitir cancelamento e contagem compartilhada no transporte

**What**: Adicionar signal e onBytes opcionais; cancelar reader ao falhar callback, propagar ServiceError original, limpar listeners/timers. Nenhuma mudança para consumidores sem essas opções.

**Where**: `src/catalog/fetch.ts`

**Depends on**: T2

**Reuses**: fetchBytes e limites HTTP existentes.

**Requirement**: KNW-05, KNW-06, KNW-35, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Abort externo encerra conexão pendente; callback observa chunks; timeout/redirect/limites antigos continuam válidos.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: integration — I2 e regressões de fetch no arquivo core.integration.test.ts.

**Gate**: Full

**Commit**: `feat(http): support bounded corpus cancellation`

### T4: Carregar snapshot documental validado

**What**: Implementar carga atômica, quatro fetches, prazo total, orçamento, normalização, hash, TTL e single-flight; injetar clock/deadline para teste sem ampliar configuração pública.

**Where**: `src/knowledge/repository.ts`

**Depends on**: T3

**Reuses**: Padrão do CatalogRepository e transporte de T3.

**Requirement**: KNW-03, KNW-05, KNW-06, KNW-07, KNW-08, KNW-09, KNW-10, KNW-35, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Corpus com CRLF/hidden valida; mismatch nunca publica; falha cancela irmãs; cache concorre e renova sem misturar versões.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: integration — I3/I4/I5 no arquivo core.integration.test.ts.

**Gate**: Full

**Commit**: `feat(knowledge): cache verified document snapshots`

### Phase 2: Operações e protocolo

### T5: Implementar busca lexical

**What**: Implementar searchKnowledge e envelope documental; usar algoritmos e scores literais do design.

**Where**: `src/knowledge/service.ts`

**Depends on**: T4

**Reuses**: Snapshot imutável e padrões do SkillsService.

**Requirement**: KNW-11, KNW-12, KNW-13, KNW-14, KNW-15, KNW-16, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Scores 3/1 e 7/3 da fixture, AND de tokens, hidden, filtros, paginação e excerpt conferidos; versão divergente falha.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: unit — U1 no arquivo mcp-tools.test.ts, inicialmente serviço direto.

**Gate**: Quick

**Commit**: `feat(knowledge): search documentation text`

### T6: Implementar leitura paginada de documento

**What**: Acrescentar getDocument com offset por ponto de código, orçamento UTF-8 e continuação; criar helper local de prefixo reaproveitável.

**Where**: `src/knowledge/service.ts`

**Depends on**: T5

**Reuses**: Envelope de T5 e corpus de T4.

**Requirement**: KNW-11, KNW-12, KNW-17, KNW-18, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Caso do emoji e offset final/além passam; hash e total referem-se ao documento inteiro; ausência/hidden são indistinguíveis.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: unit — U2 no arquivo mcp-tools.test.ts.

**Gate**: Quick

**Commit**: `feat(knowledge): read bounded document pages`

### T7: Implementar contexto de documentos

**What**: Acrescentar getContext com deduplicação estável, validação de todos os paths antes da composição e orçamento agregado.

**Where**: `src/knowledge/service.ts`

**Depends on**: T6

**Reuses**: Prefixo UTF-8 e consulta por path de T6.

**Requirement**: KNW-11, KNW-12, KNW-19, KNW-20, KNW-21, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] A,A,B deduplica; usedBytes nunca excede limite; prefixos/omitidos/vazios obedecem contrato; um path inválido impede resposta parcial.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: unit — U3 no arquivo mcp-tools.test.ts.

**Gate**: Quick

**Commit**: `feat(knowledge): assemble bounded document context`

### T8: Conectar as três tools ao protocolo

**What**: Registrar schemas/tools, injetar serviço no composition root e na factory HTTP; ajustar src/index.ts e src/http/app.ts apenas nessa composição. Atualizar expectativa exata de tools no smoke/testes para sete, mantendo o smoke existente funcional antes da ampliação de T10.

**Where**: `src/mcp/server.ts`

**Depends on**: T7

**Reuses**: handler/result/annotations, transporte stateless e inputs de T2.

**Requirement**: KNW-01, KNW-02, KNW-12, KNW-22, KNW-28, KNW-29, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Sete tools com outputs validados; inputs inválidos não acessam repositório; knowledge indisponível não quebra skills/health; instância de cache compartilhada.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: unit + integration — U4/I6 e calls pelo InMemoryTransport para U1/U2/U3.

**Gate**: Build

**Commit**: `feat(mcp): expose knowledge tools`

### Phase 3: Comandos e entrega

### T9: Publicar catálogo de comandos e prompts

**What**: Consolidar descritores e schemas reutilizáveis das sete tools; registrar prompts via src/mcp/prompts.ts no servidor. Essa extração serve aos prompts e à exportação, sem lógica de negócio duplicada.

**Where**: `src/mcp/command-catalog.ts`

**Depends on**: T8

**Reuses**: Schemas registrados em T8 e registerPrompt do SDK v2.

**Requirement**: KNW-23, KNW-24, KNW-25, KNW-36, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Sete prompts descobertos; argumentos tipados idênticos aos da tool; zero chamadas upstream; erro de parâmetros correto; nenhum nome de servidor de cliente fixado como tool ID.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: unit + integration — U5/I6 nos dois arquivos existentes.

**Gate**: Build

**Commit**: `feat(mcp): publish portable tool prompts`

### T10: Ampliar o smoke para tools e prompts

**What**: Validar sete tools e sete prompts, chamar as três novas tools e verificar cada família de versão separadamente; preservar sintaxe CLI atual e suporte fixture/live.

**Where**: `scripts/smoke.mjs`

**Depends on**: T9

**Reuses**: Client oficial e validadores existentes.

**Requirement**: KNW-02, KNW-31, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Conjuntos faltantes/extras e envelopes divergentes falham; consulta encontrada é lida e agregada com versão esperada; resultado final inclui versões das duas famílias.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: integration — I7 no arquivo core.integration.test.ts; HTTP fixture com ambas as famílias.

**Gate**: Full

**Commit**: `test(smoke): exercise knowledge and command discovery`

### T11: Gerar adaptadores de comandos

**What**: Implementar exportador/check determinístico e scripts npm; produzir artefatos integrations conforme commands.md a partir do catálogo. A saída gerada é parte do mesmo componente, não uma implementação por harness.

**Where**: `scripts/export-commands.mjs`

**Depends on**: T10

**Reuses**: Catálogo e templates comuns de T9; Node fs/crypto; Agent Skills.

**Requirement**: KNW-26, KNW-27, KNW-36, KNW-37, KNW-38, KNW-30

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Quatro adaptadores + portable contêm os mesmos sete mapeamentos; repetir gera bytes idênticos; check não escreve; configuração pessoal permanece intocada.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: integration — I8 no arquivo core.integration.test.ts; expectativas literais e diretório temporário.

**Gate**: Build + commands:check

**Commit**: `feat(commands): export harness command adapters`

### T12: Documentar uso e comprovar entrega local

**What**: Atualizar uso das tools, custo de carga, versões e atalhos/instalação por harness; executar gates, Docker e roteiro UAT. Registrar evidências operacionais no registro de execução da tarefa, sem criar relatório de verificador por conta própria.

**Where**: `README.md`

**Depends on**: T11

**Reuses**: docker:rebuild, docker:start, smoke e commands:check.

**Requirement**: KNW-26, KNW-27, KNW-32, KNW-33

**Tools**: CLI/filesystem; Context7 ao usar APIs; skills tlc-spec-driven e entregas. T11 consulta também skill-creator para o formato de wrappers, sem instalar skills remotas. T12 usa SDK/CLI e clientes disponíveis.

**Done when**:

- [x] Smoke ao container passa; OpenCode/Codex fazem chamadas reais; matriz dos quatro clientes informa comprovado/pendente honestamente; entrega pronta para verificador.
- [x] Gate abaixo aprovado; resultados/contagens reais registrados nesta tarefa.
- [x] Status/rastreabilidade atualizados antes do commit atômico.

**Tests**: operational — Docker e UAT conforme test-plan.md; sem novo arquivo automatizado.

**Gate**: Build + Operations

**Commit**: `docs(mcp): document knowledge and portable commands`

## Task Granularity Check

Cada tarefa entrega um componente, uma operação, uma integração ou um documento. Testes e atualizações SDD pertencem à própria tarefa, não são entregáveis separados.

| Task | Unidade | Suportes coesos | Avaliação |
| --- | --- | --- | --- |
| T1 | Emenda de governança | Próxima AD livre e estado | Coesa |
| T2 | Contrato knowledge | Códigos de erro e testes | Coesa |
| T3 | Transporte limitado | Testes | Coesa |
| T4 | Repositório | Testes de snapshot | Coesa |
| T5 | Busca | Testes de busca | Coesa |
| T6 | Leitura | Testes de leitura | Coesa |
| T7 | Contexto | Testes de orçamento | Coesa |
| T8 | Integração de serviço MCP | Composition root, HTTP, cardinalidade smoke e testes | Múltiplos pontos necessários à mesma integração, sem entrega intermediária quebrada |
| T9 | Catálogo e sua exposição como prompts | Schemas compartilhados e registro | Uma definição de comandos com descoberta testável |
| T10 | Smoke | Teste HTTP do utilitário | Coesa |
| T11 | Exportador | Scripts npm e saídas geradas | Um gerador, não quatro implementações de domínio |
| T12 | Roteiro operacional | Docker/UAT e evidências | Coesa |

## Diagram-Definition Cross-Check

| Task | Depends On | Diagram Shows | Status |
| --- | --- | --- | --- |
| T1 | None | Raiz | Match |
| T2 | T1 | T1 -> T2 | Match |
| T3 | T2 | T2 -> T3 | Match |
| T4 | T3 | T3 -> T4 | Match |
| T5 | T4 | T4 -> T5 | Match |
| T6 | T5 | T5 -> T6 | Match |
| T7 | T6 | T6 -> T7 | Match |
| T8 | T7 | T7 -> T8 | Match |
| T9 | T8 | T8 -> T9 | Match |
| T10 | T9 | T9 -> T10 | Match |
| T11 | T10 | T10 -> T11 | Match |
| T12 | T11 | T11 -> T12 | Match |

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| --- | --- | --- | --- | --- |
| T1 | Governança | none | none + documental | OK |
| T2 | Parser | integration | integration I1 | OK |
| T3 | Transporte | integration | integration I2 | OK |
| T4 | Repositório | integration | integration I3/I4/I5 | OK |
| T5 | Busca | unit | unit U1 | OK |
| T6 | Documento | unit | unit U2 | OK |
| T7 | Contexto | unit | unit U3 | OK |
| T8 | Protocolo | unit + integration | U4/I6 e tools reais | OK |
| T9 | Prompts | unit + integration | U5/I6 | OK |
| T10 | Smoke | integration | I7 | OK |
| T11 | Exportador | integration | I8 | OK |
| T12 | Operação | operational | Docker/UAT | OK |

## Fechamento após T12

Acionar verificador independente automaticamente conforme TLC, sem confundir com outra tarefa funcional. Ele revisa os 38 requisitos, executa sensor em cópias temporárias, registra limitações dos clientes ausentes e produz validation.md. Apenas então executar validate_state.py knowledge-tools. Falhas viram correções com commits e nova verificação; não marcar requisitos Verified por compilação ou por menu de comandos.
