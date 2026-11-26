# Skills MCP MVP Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implementar com a skill **tlc-spec-driven**, ativada por nome e seguindo Execute e Critical Rules. Se a skill estiver indisponível, informar o usuário e não substituir silenciosamente o fluxo.

Cada tarefa inclui seus testes, gate, atualização de tasks.md e rastreabilidade antes de seu commit atômico. Não remover ou enfraquecer testes para obter aprovação. Após a última tarefa, executar verificador independente com sensor de discriminação e gerar validation.md com evidências reais.

**Design:** .specs/features/skills-mcp-mvp/design.md
**Status:** concluído; 12/12 tarefas implementadas e verificadas independentemente.
**Entrega desta etapa:** documentos SDD. Os comandos abaixo são contratos a criar, não scripts existentes.

**Restrição de testes desta iteração:** existem exatamente dois arquivos de teste. `tests/mcp-tools.test.ts` concentra os testes unitários das quatro Tools em uma unidade. `tests/core.integration.test.ts` concentra configuração, catálogo, cache, HTTP, lifecycle e smoke. Cada tarefa acrescenta ao arquivo correspondente apenas os cenários relevantes aos seus requisitos.

## Test Coverage Matrix

Origem: repositório inicialmente vazio, CONSTITUTION.md, spec.md e decisão do usuário em 2026-11-25: unitários + integração com catálogo controlado + smoke do container. Não há testes legados para inferir. Cobrir todo critério e caso limite; manter testes com a tarefa que cria o comportamento.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Toolchain estático | build/revisão | Scripts e configuração compilam; sem teste que replique config | raiz | npm run typecheck; npm run lint; npm run build |
| Core: configuração, catálogo, cache e HTTP | integration | Fluxos centrais, limites materiais e falhas de origem | tests/core.integration.test.ts | npm run test:integration |
| Tools MCP | unit | Descoberta e validação individual das quatro Tools, incluindo erro útil | tests/mcp-tools.test.ts | npm run test:unit |
| Imagem e cliente de smoke | container integration | Build e quatro Tools em processo containerizado | tests/core.integration.test.ts e scripts/smoke.mjs | npm run smoke -- http://127.0.0.1:3000/mcp live |
| README | manual acceptance | Executar roteiro real; sem teste textual artificial | README.md | Gate Release |

## Gate Check Commands

Comandos planejados: T1 cria os scripts npm; T10 cria smoke. Até lá usar os gates existentes da tarefa. node:test compila testes antes de executá-los. npm test executa unitários e integração determinística; não consulta internet. O gate Docker exige daemon acessível.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Quick | T2, T3, T6 | npm run typecheck; npm run test:unit |
| Full | T4, T5, T7, T8 | npm run typecheck; npm test |
| Build | T1 e fim de fase | npm run lint; npm run format:check; npm run typecheck; npm test; npm run build |
| Docker | T9 | Gate Build; docker build -t mcp-tdd-erp4g:dev .; iniciar imagem com fixture; cliente oficial verifica health/tools/list |
| Smoke | T10 | Gate Build; Gate Docker; npm run smoke -- http://127.0.0.1:3000/mcp fixture |
| Release | T11 | Gate Smoke; executar roteiro README; revisar git diff e rastreabilidade |
| Operations | T12 | Gate Build; npm run docker:rebuild; docker stop mcp-tdd-erp4g; npm run docker:start; npm run smoke -- http://127.0.0.1:3100/mcp live |

O bootstrap T1 ainda não possui testes de produto: npm test pode apresentar ausência explícita apenas nesse commit inicial, sem declarar cobertura. A partir de T2, nenhuma suíte comportamental pode usar passWithNoTests ou equivalente. O gate Build completo com todos os testes é obrigatório ao concluir a fase 1.

## Execution Plan

Execução sequencial. As dependências abaixo indicam a ordem escolhida, inclusive quando módulos poderiam ser desenvolvidos separadamente. O plano tem três fases e doze tarefas. No início de Execute, oferecer a delegação prevista no TLC antes de despachar workers; a especificação não autoriza workers automaticamente. O verificador final independente segue a regra própria da skill.

```text
T1 -> T2 -> T3 -> T4 -> T5 -> T6 -> T7 -> T8 -> T9 -> T10 -> T11 -> T12
```

Fase 1: T1 a T5, base e acesso ao catálogo.
Fase 2: T6 a T8, consultas e protocolo.
Fase 3: T9 a T12, imagem e operação.

## Task Breakdown

### Phase 1: Base e catálogo

#### T1: Preparar o pacote TypeScript

**Status**: Done
**What**: Base de compilação e qualidade reproduzível, com scripts npm planejados e lockfile.
**Where**: Raiz do pacote Node
**Depends on**: None
**Reuses**: Contratos desta especificação e ferramentas nativas.
**Requirement**: MCP-01, MCP-34
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Nenhum comportamento de produto; compilação, typecheck e lint aprovados. Test runner configurado para falhar quando uma suíte comportamental esperada estiver vazia.
- [x] Gate Build aprovado com lint, format:check, typecheck e build; os dois testes entram nas tarefas de comportamento.
- [x] 0 testes de negócio nesta tarefa; scripts apontam explicitamente para os dois arquivos exigidos.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: bootstrap de projeto. Configuração estática; sem testes artificiais; build e revisão dos scripts.
**Gate**: Build
**Commit**: chore(project): bootstrap typescript tooling

#### T2: Validar configuração de execução

**Status**: Done
**What**: Leitor de configuração com defaults, limites e falha antes de listen.
**Where**: src/config.ts
**Depends on**: T1
**Reuses**: Contratos desta especificação e ferramentas nativas.
**Requirement**: MCP-02
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Configuração conforme tabela; mensagem sem valor sensível; casos agregados cobrem variáveis e limites materiais.
- [x] Gate Quick aprovado: typecheck e 3 testes de integração com múltiplas asserções.
- [x] Defaults, overrides, limites, HTTP opt-in, URL e origins validados sem expor valores inválidos.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: integration. Cenários de configuração materialmente relevantes em tests/core.integration.test.ts.
**Gate**: Quick
**Commit**: feat(config): validate runtime environment

#### T3: Validar manifesto e caminhos

**Status**: Done
**What**: Parser do catálogo que valida esquema, relações e URLs da origem.
**Where**: src/catalog/schema.ts
**Depends on**: T2
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-10, MCP-15
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Catálogo válido e vazio aceitos; qualquer violação rejeita o conjunto; nenhum destino arbitrário aceito.
- [x] Gate Quick aprovado com lint, typecheck e 5 testes acumulados.
- [x] Validação estrutural por schema e testes agregados para duplicação, traversal e destino externo.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: integration. Manifesto sintético e rejeições centrais em tests/core.integration.test.ts.
**Gate**: Quick
**Commit**: feat(catalog): validate manifest contract

#### T4: Implementar leitura HTTP limitada

**Status**: Done
**What**: Cliente de origem que controla prazo, corpo, redirecionamento e erros.
**Where**: src/catalog/fetch.ts
**Depends on**: T3
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-16, MCP-17, MCP-18, MCP-19, MCP-34
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Fetch respeita prazo, tamanho, redirecionamento e status; destino do redirect recebe zero chamadas.
- [x] Gate Full aprovado com lint, typecheck e 6 testes acumulados.
- [x] Teste agregado comprova sucesso e quatro classes materiais de falha sem expor corpo remoto.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: integration. Servidor HTTP loopback controlado em tests/core.integration.test.ts.
**Gate**: Full
**Commit**: feat(catalog): bound upstream http reads

#### T5: Implementar snapshot e leitura verificada

**Status**: Done
**What**: Repositório do catálogo com cache, single-flight e verificação de conteúdo.
**Where**: src/catalog/repository.ts
**Depends on**: T4
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-11, MCP-12, MCP-13, MCP-20, MCP-21, MCP-22, MCP-23, MCP-24, MCP-34
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Cache, single-flight, proveniência e invalidação por mismatch implementados com snapshot imutável por chamada.
- [x] Gate de encerramento da fase aprovado: lint, format, typecheck, 7 testes acumulados e build.
- [x] Teste agregado comprova 10 chamadas concorrentes, uma carga, hash válido e recarga após adulteração.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: integration. Cache, concorrência e integridade em tests/core.integration.test.ts.
**Gate**: Full
**Commit**: feat(catalog): cache snapshots and verify files

### Phase 2: Consultas e protocolo

#### T6: Implementar consultas de skills

**Status**: Done
**What**: Serviço de consulta que resolve nomes, paginação e conteúdo textual/binário.
**Where**: src/skills/service.ts
**Depends on**: T5
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-04, MCP-05, MCP-06, MCP-07, MCP-08, MCP-11, MCP-14, MCP-25, MCP-34
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Quatro operações retornam dados e proveniência definidos; nenhum arquivo é executado, instalado ou escrito.
- [x] Gate Quick aprovado com lint, typecheck, 4 testes unitários e 7 testes de integração acumulados.
- [x] Cada operação possui caso dedicado com asserções agregadas de conteúdo, manifesto, paginação e erro.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: unit. Operações agregadas do serviço por meio das Tools em tests/mcp-tools.test.ts.
**Gate**: Quick
**Commit**: feat(skills): expose catalog queries

#### T7: Registrar as ferramentas MCP

**Status**: Done
**What**: Adaptador MCP com schemas, envelopes e logs de chamadas.
**Where**: src/mcp/server.ts
**Depends on**: T6
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-03, MCP-09, MCP-19, MCP-27, MCP-31, MCP-34
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Cliente oficial em memória lista exatamente quatro Tools e chama cada uma individualmente.
- [x] Gate Full aprovado: 4 testes unitários, 7 testes de integração, format, typecheck e build.
- [x] Schemas de entrada/saída, conteúdo estruturado, texto equivalente e erro de domínio validados.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: unit. tests/mcp-tools.test.ts usa transporte em memória e cliente SDK; não substitui dispatch por chamada direta ao handler.
**Gate**: Full
**Commit**: feat(mcp): register readonly skill tools

#### T8: Servir MCP por HTTP

**Status**: Done
**What**: Aplicação HTTP com bootstrap, health, Origin e encerramento de processo.
**Where**: src/http/app.ts
**Depends on**: T7
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-26, MCP-28, MCP-29, MCP-30, MCP-34
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Cliente oficial conecta por Streamable HTTP sem sessão; health e proteção de Origin funcionam.
- [x] Gate de encerramento da fase aprovado: 4 testes unitários, 8 de integração, format, typecheck e build.
- [x] Bootstrap não consulta catálogo; listener possui fechamento com orçamento de 10 segundos.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: integration. HTTP, health, Origin e lifecycle em tests/core.integration.test.ts; src/index.ts é wiring necessário do mesmo componente.
**Gate**: Full
**Commit**: feat(http): serve stateless mcp transport

### Phase 3: Imagem e operação

#### T9: Empacotar o runtime em Docker

**Status**: Done
**What**: Imagem multi-stage executável e seu contexto mínimo de build.
**Where**: Dockerfile
**Depends on**: T8
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-32
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Imagem usa usuário não root; health e tools/list reais passam; runtime não contém devDependencies e não depende do checkout.
- [x] Gate Docker aprovado com comandos e resultados registrados.
- [x] Mínimo 5 asserções: usuário, conteúdo runtime, health, tools/list e encerramento; registrar comandos e image ID.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: container integration. Build e integração de container na mesma tarefa; .dockerignore e .env.example acompanham o contrato de entrega.
**Gate**: Docker
**Commit**: build(docker): package standalone mcp runtime

#### T10: Criar verificador de conexão ao container

**Status**: Done
**What**: Smoke CLI que executa as quatro tools em fixture ou origem live.
**Where**: scripts/smoke.mjs
**Depends on**: T9
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-35
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] CLI falha diante de tool ausente ou resposta inválida e fecha cliente em finally; prova funcional das quatro operações no container.
- [x] Gate Smoke aprovado com comandos e resultados registrados.
- [x] Mínimo 3 testes do CLI e 1 execução completa ao container; modo live registra fonte/versão sem baseline de hashes fixos.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: container integration. Execução real do CLI e do container coberta em tests/core.integration.test.ts.
**Gate**: Smoke
**Commit**: test(mcp): verify container connection end to end

#### T11: Documentar a operação reproduzível

**Status**: Done
**What**: README operacional com build, execução local, conexão e diagnóstico.
**Where**: README.md
**Depends on**: T10
**Reuses**: Contratos do design e componentes das tarefas anteriores.
**Requirement**: MCP-33, MCP-36
**Tools**: Context7 para APIs; shell e apply_patch locais; tlc-spec-driven. cicd em T9; entregas nos gates; postman:mcp-testing pode complementar diagnóstico de protocolo, sem substituir o cliente oficial exigido.

**Done when**:
- [x] Roteiro funciona em checkout limpo, porta publicada em loopback e limitações explícitas; todas as evidências finais reunidas.
- [x] Gate Release aprovado com comandos e resultados registrados.
- [x] Mínimo 5 verificações: build, bind do host, conexão, erros/diagnóstico e parada.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: manual acceptance. Aceitação manual seguindo os comandos; não gerar testes que só comparem frases do README.
**Gate**: Release
**Commit**: docs(mcp): document local docker workflow

#### T12: Automatizar o ciclo Docker local

**Status**: Done
**What**: Atalhos npm para reconstruir, substituir, validar e reiniciar o container local.
**Where**: package.json, scripts/docker-rebuild.mjs e README.md
**Depends on**: T11
**Reuses**: Dockerfile, health HTTP e scripts/smoke.mjs.
**Requirement**: MCP-37, MCP-38
**Tools**: Context7 para Docker e npm; shell e apply_patch locais; tlc-spec-driven e cicd.

**Done when**:
- [x] `npm run docker:rebuild` constrói a imagem antes de remover o container homônimo, recria o bind `127.0.0.1:3100:3000`, aguarda health e aprova o smoke live.
- [x] `npm run docker:start` inicia o container existente depois de uma parada sem criar outro container.
- [x] Gate Operations aprovado e documentado; os dois arquivos de teste existentes continuam passando sem novo arquivo de teste.
- [x] Atualizar rastreabilidade e status na mesma alteração do commit.

**Tests**: aceitação operacional real. Executar os dois scripts contra Docker e manter os dois arquivos de teste existentes.
**Gate**: Operations
**Commit**: build(docker): automate local container lifecycle

## Task Granularity Check

| Task | Entrega coesa | Status |
| --- | --- | --- |
| T1 | Preparar o pacote TypeScript; testes e wiring indispensáveis acompanham a entrega | OK |
| T2 | Validar configuração de execução; testes e wiring indispensáveis acompanham a entrega | OK |
| T3 | Validar manifesto e caminhos; testes e wiring indispensáveis acompanham a entrega | OK |
| T4 | Implementar leitura HTTP limitada; testes e wiring indispensáveis acompanham a entrega | OK |
| T5 | Implementar snapshot e leitura verificada; testes e wiring indispensáveis acompanham a entrega | OK |
| T6 | Implementar consultas de skills; testes e wiring indispensáveis acompanham a entrega | OK |
| T7 | Registrar as ferramentas MCP; testes e wiring indispensáveis acompanham a entrega | OK |
| T8 | Servir MCP por HTTP; testes e wiring indispensáveis acompanham a entrega | OK |
| T9 | Empacotar o runtime em Docker; testes e wiring indispensáveis acompanham a entrega | OK |
| T10 | Criar verificador de conexão ao container; testes e wiring indispensáveis acompanham a entrega | OK |
| T11 | Documentar a operação reproduzível; testes e wiring indispensáveis acompanham a entrega | OK |
| T12 | Automatizar o ciclo Docker local e sua validação real | OK |

T1 contém os arquivos de uma única toolchain. T8 inclui a entrada de processo indispensável ao componente HTTP. T9 inclui filtros do contexto Docker. São unidades de entrega coesas; não agrupar lógica de catálogo ou ferramentas nesses commits.

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| --- | --- | --- | --- |
| T1 | None | None | Match |
| T2 | T1 | T1 | Match |
| T3 | T2 | T2 | Match |
| T4 | T3 | T3 | Match |
| T5 | T4 | T4 | Match |
| T6 | T5 | T5 | Match |
| T7 | T6 | T6 | Match |
| T8 | T7 | T7 | Match |
| T9 | T8 | T8 | Match |
| T10 | T9 | T9 | Match |
| T11 | T10 | T10 | Match |
| T12 | T11 | T11 | Match |

## Test Co-location Validation

| Task | Code Layer | Matrix Requires | Task Says | Status |
| --- | --- | --- | --- | --- |
| T1 | Preparar o pacote TypeScript | bootstrap de projeto | bootstrap de projeto | OK |
| T2 | Validar configuração de execução | unit | unit | OK |
| T3 | Validar manifesto e caminhos | unit | unit | OK |
| T4 | Implementar leitura HTTP limitada | integration | integration | OK |
| T5 | Implementar snapshot e leitura verificada | unit + integration | unit + integration | OK |
| T6 | Implementar consultas de skills | unit | unit | OK |
| T7 | Registrar as ferramentas MCP | integration | integration | OK |
| T8 | Servir MCP por HTTP | integration | integration | OK |
| T9 | Empacotar o runtime em Docker | container integration | container integration | OK |
| T10 | Criar verificador de conexão ao container | container integration | container integration | OK |
| T11 | Documentar a operação reproduzível | manual acceptance | manual acceptance | OK |
| T12 | Automatizar o ciclo Docker local | operational acceptance | operational acceptance | OK |

## Evidências de execução

T9: Gate Build aprovado com lint, format:check, typecheck, testes e build runtime. A imagem final `mcp-tdd-erp4g:dev` foi reconstruída com ID `sha256:26290aaea817b9c6406f2602ef4c6d03766790c64a25f8c1bcc39acf359c980c`. Inspeções confirmaram `USER node`, somente dependências de produção, ausência de testes e TypeScript no runtime, `/health` 200, as quatro Tools via cliente oficial e encerramento SIGTERM com código 0.

T10: 4 testes unitários e 11 testes de integração passaram. Três cenários exercitam o smoke: conjunto de Tools inválido, envelope inválido e fluxo completo. `npm run smoke -- http://127.0.0.1:3100/mcp live` chamou as quatro Tools no container contra o portal, selecionou `consultar-docs-tdd`, registrou a origem `https://tdd-erp.teksystem.com.br/skills/index.json`, uma versão SHA-256 e encerrou com código 0; o container também encerrou com código 0.

T11: o roteiro do README foi conferido com build da imagem, bind publicado em `127.0.0.1`, `/health`, conexão pelo cliente oficial, smoke das quatro Tools, inspeção/logs e parada com código 0. Configuração, diagnóstico, domínios separados e a limitação de instalação local estão documentados.

T12: Gate Build aprovou lint, format:check, typecheck, 4 testes unitários, 11 testes de integração e build. `npm run docker:rebuild` construiu a imagem `sha256:1beece792119e2dd35b280828938f156b904ae756bfab06689c791c12561c6d0`, substituiu o container existente, publicou `127.0.0.1:3100` e aprovou o smoke live das quatro Tools. Depois de `docker stop`, `npm run docker:start` reutilizou o container `79f6abddd559233a39193da136eba8380daf5a9e1ac1227cde020538e01f5b11`; o smoke live voltou a passar.

Verificação independente de T12: PASS. O Gate Operations foi repetido em `4501e67`: `docker:rebuild` substituiu o container homônimo por `885be2ff7a984e001a288123442dd66a48eb76264eb2f4d32bbadae2d1c53ede`, manteve o bind `127.0.0.1:3100:3000` e aprovou o smoke live. Após `docker stop`, `docker:start` reiniciou o mesmo ID e um novo smoke passou. O sensor isolado trocou `docker start` por `docker run`, obteve código 1 ao interpretar o nome como imagem e foi descartado sem alterar o checkout real.

Validação C1: FAIL. Gates e Docker passaram, mas o sensor eliminou apenas 1/3 mutações. Remediação: teste SHA com tamanho constante, TTL/renovação/TTL zero, mismatch de size com código correto, schema de path compartilhado, binário, UTF-8 inválido, ausências sem fetch, snapshots antigo/novo, dois clientes, logs e fechamento durante chamada em andamento. Segundo ciclo independente pendente.

Validação da base anterior: PASS. Os primeiros 36 requisitos foram rederivados; 15 testes, gates, Docker e smoke live passaram. O sensor isolado eliminou 3/3 mutações de SHA, TTL e path, sem alterar o checkout principal. A verificação de T12 elevou o resultado consolidado para 38/38 requisitos e 4/4 mutações eliminadas; evidências completas em `validation.md`.

As quantidades mínimas são piso de cenários distintos, não substituem cobertura dos requisitos. Parametrizações são permitidas; registrar quantidade real e correspondência AC → teste. Atualizar contagens apenas com justificativa, sem reduzir critérios ou remover casos para obter gate verde.

Ao concluir, o verificador rederiva cobertura da spec, confronta valores esperados, injeta falhas em cópia isolada e confirma que os testes falham. Não usar git stash para o sensor. Registrar diff/commits, comandos, file:line e veredito em validation.md. Se houver lacuna, corrigir e repetir dentro do limite de três ciclos do TLC.
