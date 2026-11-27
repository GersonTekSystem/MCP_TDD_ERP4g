# Knowledge tools: validação independente

**Verdict**: PASS

38/38 critérios têm evidência compatível com o resultado definido na spec. O gate passou com 39 testes, sem falhas ou skips. As cinco mutações comportamentais foram mortas. OpenCode e Codex têm chamadas reais comprovadas; runtime de Claude Code e Antigravity continua não verificado.

- Data: 2026-11-27.
- Verificador: agente independente `knowledge_verifier`, distinto dos autores, somente leitura sobre fontes e testes reais.
- Spec: `.specs/features/knowledge-tools/spec.md`; contratos normativos complementares em `design.md`, `commands.md` e `test-plan.md`.
- Diff verificado: `9614c34..df6061069e1837156685cc85346544bca2909ce3`. Planejamento `e3fb671`; reconciliação `d2e0fca`; T1..T12 de `c590a0d` a `df60610`.
- Diretrizes aplicadas: `AGENTS.md`, `CONSTITUTION.md`, decisões ativas em `.specs/STATE.md` e TLC `references/validate.md`, `sub-agents.md`, `coding-principles.md`.

## Tarefas e integridade da suíte

T1..T12 estão concluídas em `tasks.md:55`, com gates e rastreabilidade em seus commits atômicos. Sequência conferida: T1 `c590a0d`, T2 `ca8e660`, T3 `a45fb72`, T4 `9359512`, T5 `bb6d46d`, T6 `563aafe`, T7 `ad75c7b`, T8 `3773b27`, T9 `ca55022`, T10 `bc930c6`, T11 `339d093`, T12 `df60610`.

Baseline recontado em `9614c34`: 4 testes unitários e 17 de integração, 21 no total. Atual: 14 unitários e 25 de integração, 39 no total, delta +18. Permanecem exatamente `tests/mcp-tools.test.ts` e `tests/core.integration.test.ts`. O diff preserva os cenários antigos; expectativas exatas de quatro tools passaram a sete conforme KNW-01. Não houve remoção, skip ou enfraquecimento de assertion para fechar o gate. O baseline documental de 15 era anterior à reconciliação remota e não foi usado como contagem real.

## Critérios ancorados na spec

As referências abaixo apontam para o HEAD verificado. Assert é a expressão executada; valores esperados vêm da spec/design ou de strings literais de fixture, sem importar scorer, normalizador ou hash de produção. Critérios operacionais usam recibos e observação real, separados da suíte estruturada.

| Critério | Resultado normativo | Evidência e expressão observável | Resultado |
| --- | --- | --- | --- |
| KNW-01 | Exatamente as sete tools, sem extras | `tests/mcp-tools.test.ts:547` `assert.deepEqual(listed.tools.map(...).sort(), [sete nomes literais])`; HTTP em `tests/core.integration.test.ts:683` | PASS |
| KNW-02 | Preservar contratos das quatro tools antigas | `tests/mcp-tools.test.ts:561` dados/paginação exatos de list; `:930` conteúdo CRLF de skill; `:970` payload binário; `:995` erro completo de arquivo; `:1028` AGENTS/hash. Integração de integridade e cache antiga em `tests/core.integration.test.ts:340` e `:434` preservada | PASS |
| KNW-03 | Validar índice/schema/limites antes dos documentos | `tests/core.integration.test.ts:1244` `assert.deepEqual(parse(valid), valid)`; `:1245` vazio; `:1247` rejeição com código/retryable exatos para limites e campos; `:1040` `assert.equal(reads, 0)` | PASS |
| KNW-04 | Rejeitar todo índice inseguro/duplicado | `tests/core.integration.test.ts:1254` tabela literal de traversal, URL, encoding, barras, extensão e tamanho; `:1273` duplicado; `:1247` `assert.throws(...KNOWLEDGE_INDEX_INVALID && retryable === false)`; `:1036` rejeição antes de fetch | PASS |
| KNW-05 | Origem configurada, redirects recusados, timeout vigente | `tests/core.integration.test.ts:307` matriz redirect/status/tamanho/timeout com códigos e retryable; `:323` `assert.equal(redirected, 0)`; construção/conferência interna de URLs em `src/knowledge/repository.ts:94` | PASS |
| KNW-06 | Abortar limites de índice, documento e corpus | `tests/core.integration.test.ts:1043` índice/documento >2097152 rejeitam UPSTREAM_TOO_LARGE; `:1145` chunked de documentos individuais <2 MiB cruza 16 MiB e rejeita com `!retryable`; `:1198` chunks somam cinco bytes | PASS |
| KNW-07 | Publicar somente corpus normalizado com SHA agregado correto | `tests/core.integration.test.ts:905` digest literal `1b868f...7749`; `:950` ordem z,a; `:954` BOM/frontmatter/espaços/CR isolado/LF final preservados; `:1050` hidden adulterado rejeita integridade; `:1064` ordem invertida rejeita | PASS |
| KNW-08 | Compartilhar carga entre concorrentes | `tests/core.integration.test.ts:945` dez consumidores; `:947` indexReads=1, `:948` documentReads=2, `:949` uma referência de snapshot; HTTP em `:741` duas consultas compartilham índice+documento | PASS |
| KNW-09 | Renovação atômica ao expirar TTL | `tests/core.integration.test.ts:964` fetchedAt exato e `:965` expiresAt=1100; `:974` referência A aos1099; `:984` renovação bloqueada aos1100; `:986` A intacto; `:990` versão B distinta e corpo/hash exatos; `:1007` TTL0 compartilha voo e `:1009` próxima chamada recarrega | PASS |
| KNW-10 | Falha sem parcial ou stale | `tests/core.integration.test.ts:997` `assert.rejects(...UPSTREAM_HTTP_ERROR)` na renovação expirada; `:1003` nova referência após recuperação e `:1004` quatro leituras; `:1050` cada falha seguida de carga íntegra | PASS |
| KNW-11 | Versão esperada divergente falha antes de dados/paths | `tests/mcp-tools.test.ts:287`, `:395`, `:534` rejeitam KNOWLEDGE_VERSION_MISMATCH retryable nas três operações; leitura/contexto usam path ausente para provar precedência; `:678` envelope protocolar exato sem dados | PASS |
| KNW-12 | Envelope de knowledge e versões separadas | `tests/mcp-tools.test.ts:614` ok/source/version/data ISO/integrity e lista exata de chaves; `:619` sem catalogVersion/catalogFetchedAt; `:418` JSON textual igual a structuredContent; `tests/core.integration.test.ts:791` separação nas duas famílias | PASS |
| KNW-13 | Normalização NFD, AND e pesos5/3/2/1/1, sem repetição | `tests/mcp-tools.test.ts:175` EXECUÇÃO resulta scores3/1; `:212` resultados literais7/3,6,1,3/1 para termos/acento/título/path/dedup; `:223` corpo score1; `:227` AND inexistente retorna vazio. Sets por campo e token único em `src/knowledge/service.ts:111` | PASS |
| KNW-14 | Filtros exatos e hidden antes da paginação | `tests/mcp-tools.test.ts:175` resposta completa exclui oculto; `:234` units/em-uso exatos; `:241` case diferente dá total0; sensor hidden confirma total3 indevido é detectado | PASS |
| KNW-15 | Score decrescente, desempate ASCII e paginação explícita | `tests/mcp-tools.test.ts:243` páginas runner/1, asserts/null, vazio/null com total2/limit1/offset; `:275` índice b,a resulta a,b em empate; `:227` vazio total0/nextOffset=null | PASS |
| KNW-16 | Metadados/sourceUrl e excerpt de até200 pontos de código | `tests/mcp-tools.test.ts:175` payload exato com metadados e linhas; `:269` 200 emojis, `:270` arquivo vazio e `:279` fallback não vazio sem ellipsis | PASS |
| KNW-17 | Páginas UTF-8, offset por ponto de código e continuação | `tests/mcp-tools.test.ts:327` primeiro prefixo1023bytes/next1023/total1030; `:347` emoji+fim=7bytes, next=null; `:359` remontagem; `:360` offset1024 começa em fim; `:362` fim/além e `:374` vazio preservam campos exatos; SDK em `:692` | PASS |
| KNW-18 | Ausente/hidden indistinguíveis, sem URL derivada do input | `tests/mcp-tools.test.ts:386` ambos rejeitam mesmo código/mensagem/retryable; `:739` erro SDK inteiro; reader fixture em `:158` só fornece snapshot, sem fetch por path; lookup em `src/knowledge/service.ts:163` | PASS |
| KNW-19 | Ordem do cliente e primeira ocorrência | `tests/mcp-tools.test.ts:444` A,A,B inclui A uma vez; `:495` b,a,b,empty resulta b,a,empty e `:499` respectivos conteúdos exatos | PASS |
| KNW-20 | Prefixos/omitidos/vazios dentro do budget | `tests/mcp-tools.test.ts:444` A1023, B=é omitido, used1023/max1024; `:463` B=b usa saldo1, empty incluído com zero, used1024; `:521` saldo zero omite b/c e inclui vazio; nextOffset/truncated por item e global comparados | PASS |
| KNW-21 | Um path ausente/hidden falha contexto inteiro | `tests/mcp-tools.test.ts:528` paths a+ausente/hidden rejeitam DOCUMENT_NOT_FOUND não retryable; `:797` erro protocolar exato sem documents/data parcial | PASS |
| KNW-22 | SDK recusa schema inválido antes do repositório | `tests/mcp-tools.test.ts:831` chaves/required/strict/annotations exatos; `:844` entradas inválidas individuais das três tools; `:864` isError e `:865` reads=0 | PASS |
| KNW-23 | Sete prompts e argumentos ordenados | `tests/mcp-tools.test.ts:1121` nomes iguais à lista literal de sete; `:1130` pares name/required iguais à tabela literal; HTTP em `tests/core.integration.test.ts:693` | PASS |
| KNW-24 | Uma mensagem user/text com tool e argumentos tipados reais | `tests/mcp-tools.test.ts:1080` sete entradas e saídas tipadas literais; `:1139` length1/role/type e `:1144` `text.includes(tool exata + nome + JSON.stringify(typed))`; `:1147` instruções essenciais; `:1197` inválidos -32602 | PASS |
| KNW-25 | Prompts puros sem upstream/tool | `tests/mcp-tools.test.ts:1166` reads knowledge0, snapshots/files skills inalterados e logs=[]; `:1205` mesma prova no erro; HTTP `tests/core.integration.test.ts:709` ambas leituras0 | PASS |
| KNW-26 | Atalhos MCP OpenCode com namespace do servidor | `.specs/features/knowledge-tools/uat-receipts.json:121` comandos tdd-erp4g:list_skills/search_knowledge; `:139` sete prompts+sete aliases; `:147` calls completed/ok=true. Raw OpenCode conferido e digest igual. Regra de chave tdd-erp em `commands.md:50` e aliases literais em `tests/core.integration.test.ts:1523` | PASS |
| KNW-27 | Sete skills Codex e prompts compatíveis depreciados, instalação explícita | `tests/core.integration.test.ts:1496` sete SKILL.md por harness com frontmatter/nome/tool; `:1515` namespace /prompts: e depreciação; `.specs/features/knowledge-tools/uat-receipts.json:26` invocações $skills em consumidor temporário, quatro calls reais; README documenta instalação opt-in | PASS |
| KNW-28 | Logs com nome/duração/outcome, sem conteúdo/args | `tests/mcp-tools.test.ts:873` outcomes exatos para três chamadas; `:881` duração/data; `:886` chaves exatas; `:893` `assert.doesNotMatch(JSON.stringify(logs), /query|paths|conteúdo literais/)` | PASS |
| KNW-29 | Knowledge falho não quebra skills/health | `tests/core.integration.test.ts:659` health exato; `:670` zero upstream; `:716` índice knowledge inválido; `:724` duas tools skills continuam sucesso com Markdown exato | PASS |
| KNW-30 | Exatamente dois arquivos com cobertura do plano | Arquivos conferidos com `rg --files`; 14 testes em `tests/mcp-tools.test.ts:168` e seguintes, 25 em `tests/core.integration.test.ts:90` e seguintes. Grupos U1..U5 e I1..I8 cobrem resultados, limites, erro e regressões; baseline21 preservado | PASS |
| KNW-31 | Smoke exige sete tools/prompts, chamadas e versões por família | `tests/core.integration.test.ts:484` conjunto tools incompleto/extra; `:536` prompts incompletos/extras; `:547` versões entre famílias distintas aceitas e divergência interna rejeitada; `:568` envelopes; `:802` smoke HTTP real ok/7/versões/path. Smoke live independente também PASS | PASS |
| KNW-32 | Docker rebuild e smoke local3100 reais | `.specs/features/knowledge-tools/uat-receipts.json:4` rebuild exit0/imagem/container/bind/usuário/smoke. Verificador confirmou docker inspect healthy/node/127.0.0.1:3100 e executou novamente smoke live com as sete calls/prompts, exit0 | PASS |
| KNW-33 | Chamadas reais e atalhos em OpenCode/Codex | `.specs/features/knowledge-tools/uat-receipts.json:32` e `:147`: list_skills, search, document e context completed/ok/source/versão; ambos clientes encadeiam expectedContentVersion. Eventos brutos conferidos; não é inferência a partir do menu ou resposta textual. Limites UI/cliente opcional em `:225` e `:228` | PASS |
| KNW-34 | Emenda anterior ao código funcional, histórico preservado | `CONSTITUTION.md:3` versão1.2.0, `:13` sete tools/wrappers, `:15` versões distintas, `:17` hash agregado, `:18` AD-002 preservada. Git confirma T1 c590a0d antes de T2 ca8e660; validações históricas MVP não reescritas | PASS |
| KNW-35 | Prazo30000/falha cancela irmãs, libera voo e recupera | `src/knowledge/schema.ts:8` constante30000; `tests/core.integration.test.ts:1115` falha/deadline privado500ms rejeitam códigos retryable, <1000ms; `:1122` só4 iniciadas/4 fechadas/active0; `:1126` retry recupera9 documentos; `:1210` abort externo e `:1226` causa original | PASS |
| KNW-36 | Catálogo único de sete IDs/schemas/tools | `tests/mcp-tools.test.ts:1128` IDs/aliases e `:1135` schema do catálogo igual a tool anunciada; `tests/core.integration.test.ts:1460` sete nomes literais e `:1486` tuples ID/prompt/alias, argumentos ordenados/schema | PASS |
| KNW-37 | Exportação determinística dos cinco formatos, sem configuração externa | `tests/core.integration.test.ts:1465`43 artefatos+manifest; `:1474` SHA e LF; `:1496` quatro pacotes skills+portable/templates; `:1522` OpenCode só commands; `:1531` repetição bytes idênticos; `:1556` sentinel fora permanece intacto; commands:check44 passou | PASS |
| KNW-38 | Check faltante/alterado/inesperado exit1 e sem escrita | `tests/core.integration.test.ts:1545` exit1; `:1551` três paths listados; `:1552` drift, ENOENT, foreign, manifesto e sentinel preservados; `:1537` mtime de check válido inalterado | PASS |

Não foram identificadas lacunas de precisão normativa. Os testes verificam valores, envelopes e estados; não apenas ocorrência de calls. Corpus literal e digest precomputado fixam a montagem independentemente da implementação. A cobertura dos casos de fronteira combina fixtures executadas e leitura das condições reais: corpus vazio, hidden, CRLF/BOM/CR isolado, UTF-8 inválido, emojis, limites/offsets, dedup/saldo zero, falhas, TTL0/positivo e concorrência. Todos-hidden decorre do mesmo filtro anterior à paginação; não há fixture exclusiva para esse arranjo. O prazo de produção30000ms foi conferido na constante; teste usa injeção500ms para provar cancelamento sem esperar30s.

## Gates executados pelo verificador

| Gate | Resultado |
| --- | --- |
| `npm run lint` | exit0 |
| `npm run format:check` | exit0, todos os arquivos conferidos |
| `npm run typecheck` | exit0 |
| `npm test` | exit0, 14+25=39 pass, 0 fail/cancelled/skipped/todo |
| `npm run build` | exit0 |
| `npm run commands:check` | exit0, 44 arquivos |
| `npm run smoke -- http://127.0.0.1:3100/mcp live` | exit0, sete tools, sete prompts e sete chamadas reais |
| `docker inspect mcp-tdd-erp4g` | running/healthy, usuário node, bind127.0.0.1:3100:3000 |
| TLC `validate_spec.py knowledge-tools` | 0 erros, 0 avisos |
| TLC `validate_tasks.py knowledge-tools` | 0 erros; aviso esperado T1 Tests:none, camada documental |
| `git diff --check` | exit0 |

Rebuild e UAT caros não foram repetidos sem motivo: o rebuild do autor tem recibo, o container foi inspecionado e o smoke completo foi reexecutado independentemente. O smoke observou catalogVersion `f94e57592e00b8db092874144cfd5c6427be3dabef0ec5c4c935626930d9bfb0` e contentVersion `2e4d7f19eecfe5ef8656f543b9293e0b56bb4766f4a387e0eebf58e60b9da9fd`, sem compará-las como versões equivalentes.

## Sensor de discriminação

Cópias temporárias de src/tests/scripts/configs, com junction de node_modules somente para leitura das dependências. Sem worktree, stash, instalação ou mutação da árvore real. Baseline da cópia: `npm test`, exit0,39 pass. Cada mutação partiu das fontes originais; TypeScript compilou com exit0 em todas. Depois rodou `node --test --test-name-pattern <padrão> dist/tests/<arquivo>.test.js` na cópia. O finally restaurou as fontes copiadas entre tentativas.

| Mutação | Local original e alteração exata | Teste/assertion que matou | Resultado |
| --- | --- | --- | --- |
| Hash ignorado | `src/knowledge/repository.ts:154`: condição passou a `hash.digest('hex') !== index.contentVersion && false` | Padrão `knowledge I1/I3:`; `tests/core.integration.test.ts:1050` esperava rejeição KNOWLEDGE_INTEGRITY_MISMATCH para hidden adulterado. Falhou com Missing expected rejection | KILLED, test exit1 |
| Hidden exposto | `src/knowledge/service.ts:104`: `document.hidden ||` virou `false ||` | Padrão `knowledge U1:`; `tests/mcp-tools.test.ts:175` deepEqual esperava total2 e só runner/asserts. Mutante retornou oculto e total3 | KILLED, test exit1 |
| Prefixo excede budget | `src/knowledge/service.ts:39`: `returnedBytes + bytes > maxBytes` virou `returnedBytes > maxBytes` | Padrão `knowledge U2:`; `tests/mcp-tools.test.ts:327` esperava returnedBytes1023/next1023. Mutante incluiu emoji e retornou1027/next1024 | KILLED, test exit1 |
| Prompt aponta tool errada | `src/mcp/prompts.ts:48`: `renderInstruction(command.toolName, ...)` virou `renderInstruction('list_skills', ...)` | Padrão `prompts U5: sete`; `tests/mcp-tools.test.ts:1144` assert do nome literal+JSON tipado tornou-se false para get_skill | KILLED, test exit1 |
| Stale após falha | `src/knowledge/repository.ts:38`: removeu descarte do expirado; `:42`: catch passou a devolver this.snapshot na falha | Padrão `knowledge I3/I4:`; `tests/core.integration.test.ts:997` esperava rejeição na renovação falha. Mutante resolveu com snapshot expirado: Missing expected rejection | KILLED, test exit1 |

Resultado: 5 injetadas,5 mortas,0 sobreviventes; profundidade ampliada aos cinco riscos do test-plan. Nenhuma morte foi erro de compilação. `git status --porcelain` era vazio antes do sensor e continuou vazio depois; condições originais em repository/service/prompts e node_modules real conferidas novamente. A única escrita posterior na árvore é este relatório.

Limpeza: a chamada de remoção do scratch ficou pendente e foi interrompida pelo orquestrador. Verificação posterior confirmou scratch e junction ainda intactos, fontes reais inalteradas. Para evitar uma remoção recursiva concorrente/arriscada, o resíduo temporário foi deixado explicitamente em `%TEMP%/tdd-knowledge-sensor-3814ce50edf54c279a9a50389e95fbca`; não é consumido pelo projeto. Não houve alegação de limpeza concluída. Antes de removê-lo, deve-se remover somente a junction node_modules, sem tocar seu destino. Esse resíduo não contém mudança na implementação entregue.

## Harnesses e recibos operacionais

| Cliente | Adaptador gerado | Testes estruturais | Descoberta | Call real | Evidência/limite |
| --- | --- | --- | --- | --- | --- |
| OpenCode2.3.0 | Sim | PASS | 7 MCP prompts+7 aliases | PASS: list,search,document,context | Configuração temporária via OPENCODE_CONFIG; session.command do engine seguido de metadata.toolCalls completed e envelopes ok. Sem claim de menu visual |
| Codex CLI0.172.0 | Sim | PASS | Skills explícitas no consumidor temporário | PASS: list,search,document,context | gpt-6.1-sol/medium, ephemeral/ignore-user-config, endpoint local e sandbox de leitura; quatro eventos mcp_tool_call completed. Sem claim de seletor IDE |
| Claude Code | Sim | PASS | Não executada | Não verificado | CLI/app ausente; nenhum runtime PASS alegado |
| Antigravity | Sim | PASS | Não executada no consumidor isolado | Não verificado | UI instalada, sem consumidor MCP autenticado isolado; captura opcional paralisou e foi interrompida. Sem falha funcional observada ou runtime PASS |
| Portable | Sim | PASS | Depende do consumidor | Não se aplica | Templates neutros e Agent Skills entregues; nenhuma sintaxe universal prometida |

Os recibos sanitizados persistem em `.specs/features/knowledge-tools/uat-receipts.json:21` e `:116`. O verificador leu os brutos temporários, além dos resumos: Codex `codex-events.jsonl` SHA256 `33dbb64212edd2ac2e73be37d76fc4f14ab7badd0ee78f457aecd63063bf76d9`; OpenCode `opencode-get_knowledge_context.json` SHA256 `f2b0e90973d7bfa4390daa00835036ccedc3529ce9818a57cbfb2cc62764534e`. Ambos coincidem exatamente com os digests registrados. No bruto OpenCode foram conferidos toolCalls/status/input e os quatro conteúdos JSON ok=true; no Codex, quatro itens completed e structured_content/source/versões. Os brutos permanecem somente no consumidor temporário; não se imprimiram credenciais ou corpos documentais no relatório.

Documento/contexto em ambos os clientes usaram `units/p39-tdd-run-irunner.md`, expectedContentVersion acima,5457 bytes completos e sem omissões. A chamada pelo engine de comando é evidência de acionamento real; não comprova apresentação visual do menu. Um aviso de YAML em skill pessoal alheia do Codex não impediu as chamadas exigidas nem motivou alteração de perfil.

## Qualidade e fechamento

Mudanças pertencem ao corpus, consultas, protocolo, smoke, adaptadores e documentação da feature. Reuso de fetch, configurações e handler existentes; sem infraestrutura ou dependência npm nova. SDK oficial e versões fixadas mantidos. AD-002/Jenkins/ALLOWED_HOSTS e histórico MVP preservados. Não se observaram funcionalidades fora do escopo, abstrações genéricas desnecessárias ou testes sem relação com critério/edge case/regressão. Camada de domínio tem evidência por operação e protocolo tem caminhos de sucesso, entrada inválida e erro.

Nenhum gap funcional ou de precisão foi encontrado; nenhum plano corretivo é necessário. Nenhuma lição foi inventada: clean PASS não registra lessons. Autor deve atualizar estados SDD para Verified e incluir este relatório no commit de fechamento. O gate TLC de estado é executado após gravar este relatório; sua saída é comunicada ao orquestrador. Runtime dos clientes opcionais e limpeza residual permanecem explicitamente limitados como descrito acima.
