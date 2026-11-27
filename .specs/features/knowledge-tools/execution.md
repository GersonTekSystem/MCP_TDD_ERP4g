# Execução knowledge-tools

Implementing. Commits locais; sem push, deploy ou alteração do portal. Validação independente reservada ao verificador após T12.

## Reconciliação e baseline

Planejamento e3fb671; merge local d2e0fca de origin/master 9614c34. STATE conciliou AD-002 e preservou handoff histórico. Constituição 1.1.0, Jenkinsfile e ALLOWED_HOSTS preservados. Baseline real: npm test, 4 unitários + 17 integração = 21, todos pass, zero skip.

## T1

Assumptions: adotar defaults aprovados; pr?ximo ID AD-003 e versão 1.2.0 livres. Files: CONSTITUTION.md, STATE e status/rastreabilidade SDD. Success: revis?o dos seis pontos da emenda e validadores documentais.

Emenda explicita missão, escopo histórico, sete tools/prompts, wrappers gerados, versões distintas e integridade agregada. AD-002 e princípio 7 preservados. Nenhuma alteração funcional. Gate: validate_spec/validate_tasks, zero erros (aviso esperado T1 sem testes); git diff --check verde. Contagem baseline 21.

Adequacy A/C: T1 não cria comportamento execut?vel e a matriz exige none; seis pontos do design conferidos em CONSTITUTION e AD-003. B: sem testes rasos; D: AGENTS/CONSTITUTION/tasks seguidos. Status: Implemented, não Verified.

## T2

Assumptions: approved design defines strict inputs and index metadata; no network in parser. Files: knowledge/schema.ts, errors.ts, core.integration.test.ts and task/spec records. Success: I1 rejects every unsafe path/type/limit and accepts valid/empty index.

Gate Full: npm test + typecheck green; 4 unit + 18 integration = 22, zero skipped. New I1 aggregation only, existing tests preserved.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-03 valid/empty/schema/limits | tests/core.integration.test.ts:675 `assert.deepEqual(parse(valid), valid)`; :676 `assert.deepEqual(...documents, [])`; :678 `assert.throws(...code === 'KNOWLEDGE_INDEX_INVALID' && ...retryable === false)` | Accepted valid/empty; precise error invalid | Yes |
| KNW-04 all unsafe/duplicate paths | tests/core.integration.test.ts:678 `assert.throws(...)`, invoked by path and duplicate cases :683-725 | Whole index rejected | Yes |
| T2 input bounds, KNW-30 | tests/core.integration.test.ts:728/:733/:738 `assert.deepEqual(...parse(...), {...})`; :743/:756/:758/:762/:768 `assert.equal(...safeParse(...).success, false)` | Exact defaults, no coercion/unknown fields, bounds | Yes |

Reverse map: every I1 assertion above maps to KNW-03/04, T2 schemas or KNW-22 preparation. Existing regressions unchanged. A/B/C/D pass: meaningful values/error code, no speculative tests, only two test files, native node:test per AGENTS/tasks. Protocol no-access proof belongs to T8; repository prefetch proof to T4. Status: Implemented, not Verified.

## T3

Assumptions: additive fetch options, existing classifications preserved. Files: catalog/fetch.ts, core.integration.test.ts and records. Success: abort closes open body, byte callback sees all payload before retention, original ServiceError survives callback, old callers remain green.

Gate Full: npm test + typecheck green; 4 + 19 = 23 tests, zero skip. Existing transport scenarios retained.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-35 external abort | tests/core.integration.test.ts:728 `assert.rejects(...code === 'UPSTREAM_UNAVAILABLE' && error.retryable)`; :734 `assert.equal(abortedReads, 1)` | Retryable external cancellation and closed connection | Yes |
| KNW-06 synchronous bytes/callback cause | tests/core.integration.test.ts:715 `assert.equal(..., 'abcde')`; :716 `assert.equal(chunks.reduce(...), 5)`; :736 `assert.rejects(...error === primary)` | Full payload counted, exact shared-budget error | Yes |
| KNW-05 regressions/preaborted | tests/core.integration.test.ts:748 `assert.rejects(...)`; :753 `assert.equal(..., 'abcde')`; existing transport aggregation :261 | Old redirect/status/timeout/size contracts unchanged | Yes |

Reverse map: every new I2 assertion maps to T3 byte/cancel or old-consumer requirements; no framework tests. A/B/C/D pass: value/error identity and real socket close, no weakening/skips, native tests/two files. Status: Implemented, not Verified; repository primary-cause/total-deadline proof in T4.

## T4

Assumptions: process-local lazy snapshot; private test clock/deadline, production total deadline 30000ms; bounded concurrency four. Files: knowledge/repository.ts, core.integration.test.ts, records. Mechanical gate fix: Prettier normalized preexisting config.ts/http/app.ts formatting from remote merge; no behavior changes.

Gate Full and phase-end Build green: lint, format:check, typecheck, npm test and build. 4 unit + 23 integration = 27, zero skip. Initial compile failed on overloaded helper type; fixed RequestListener annotation. Lint required typed allocation and Error narrowing; no test assertions changed.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-07 exact hash/order/hidden/CRLF/frontmatter/BOM/LF | tests/core.integration.test.ts:704 `assert.equal(...contentVersion, '1b868f5f43d39348634afc0194c00dec9d85085e12ee00e8cce546f624fe7749')`; :751-761 content/hash/bytes/hidden exact; :862 `assert.rejects(...KNOWLEDGE_INTEGRITY_MISMATCH)` | Exact corpus assembly, hidden participates, no stripping | Yes |
| KNW-08/09 immutable singleflight/TTL0/expiry | tests/core.integration.test.ts:744-749 reads/identity/order; :764 `assert.equal(Object.isFrozen(...)..., true)`; :772 `assert.equal(await repository.getSnapshot(), a)`; :788-807 A/B hash/content/identity/reads | One load, atomic reference, precise expiry, TTL0 reload | Yes |
| KNW-10 failures recover with no stale | tests/core.integration.test.ts:795 `assert.rejects(...)`; :801 `assert.notEqual(c, b)`; :802 `assert.equal(indexReads, 4)`; :853 precise restored hash | Expired/partial snapshot never returned | Yes |
| KNW-03/04 validate before fetch | tests/core.integration.test.ts:834 `assert.rejects(...KNOWLEDGE_INDEX_INVALID)`; :838 `assert.equal(reads, 0)` | No document fetch for invalid index | Yes |
| KNW-06 byte/index/document/corpus limits and encoding | tests/core.integration.test.ts:848 `assert.rejects(...error.code === code)`; :943 `assert.rejects(...UPSTREAM_TOO_LARGE && !error.retryable)`; :949 `assert.deepEqual(...documents, [])` | Correct error, recovery, chunked aggregate capped | Yes |
| KNW-35 four fetches, primary failure/deadline, cancel/no queue/retry | tests/core.integration.test.ts:903 `assert.equal(peak, 4)`; :913 `assert.rejects(...error.code === code && error.retryable)`; :920-924 started=4/closed=4/active=0/recovery docs=9 | Max four, deadline/error closes siblings and frees next load | Yes |
| Empty index | tests/core.integration.test.ts:869 `assert.equal(empty.contentVersion, digest(''))`; :870 `assert.deepEqual(empty.documents, [])` | Empty corpus SHA accepted | Yes |

Reverse map: I3/I4 assertions map to KNW-07..10; I1/I3 to KNW-03/04/06/07; I5 to KNW-06/35. A/B/C/D pass: real fixture HTTP values, exact hashes, actual close events and recovery; no assertion weakening, no third test file. Status: Implemented, not Verified.

## T5

Assumptions: exact lexical weights/AND/ASCII order from approved design, each request retains one snapshot. Files: knowledge/service.ts, mcp-tools.test.ts, records. Success: fixed independent fixture scores and full response fields.

Quick gate: 5 unit tests passed, typecheck green, 23 integration retained (28 total tracked). Zero skipped. New U1 only.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-12 provenance and search payload | tests/mcp-tools.test.ts:174 `assert.deepEqual(execution, {...})` | Exact source/version/date/integrity and every result field, scores 3/1 | Yes |
| KNW-13 tokens, accent/case, weights and body | tests/mcp-tools.test.ts:217 `assert.deepEqual(...scores, scores)` literals 7/3,6,1,3/1; :222 body result exact; :226 zero AND response | Literal ranking, dedup, AND | Yes |
| KNW-14 hidden/filter exact | tests/mcp-tools.test.ts:174 excludes hidden; :234 `assert.deepEqual(...paths, ['units/asserts.md'])`; :241 `assert.equal(...total, 0)` | Case-sensitive group/state | Yes |
| KNW-15 pagination/order/empty | tests/mcp-tools.test.ts:248 `assert.deepEqual(...paths, paths)`; :252-255 total/limit/offset/nextOffset exact; :274 tied paths a,b; :282 empty results | Explicit continuation and ASCII tie order | Yes |
| KNW-16 excerpt | tests/mcp-tools.test.ts:268 `assert.equal(...excerpt, 'emoji'.repeat(200))`; :269 empty excerpt; :278 fallback line exact | 200 code points, original text, no ellipsis | Yes |
| KNW-11 version | tests/mcp-tools.test.ts:286 `assert.rejects(...KNOWLEDGE_VERSION_MISMATCH && error.retryable)` | Error before any results | Yes |

Reverse map: every new U1 assertion maps to rows above. A/B/C/D pass: literal expected values independent of production scorer/hash, complete envelope deep equality, no speculative tests or test deletion. Status: Implemented search; shared version/envelope requirements remain Implementing until T8.

## T6

Assumptions: offsets count Unicode code points; UTF-8 bytes constrain content only; lookup uses snapshot paths without I/O. Files: knowledge/service.ts, mcp-tools.test.ts and records. Success: literal emoji boundary, full-document metadata and indistinguishable missing/hidden errors.

Quick gate: 6 unit tests passed and typecheck green; 29 tracked total including 23 retained integrations. Zero skips.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-12/17 first page all fields | tests/mcp-tools.test.ts:325 `assert.deepEqual(first, {...})` | Exact envelope, 1023 bytes, nextOffset=1023, truncated=true, total=1030/full hash | Yes |
| KNW-17 continuation/code points | tests/mcp-tools.test.ts:345 `assert.deepEqual(second.data, {...})`; :357 `assert.equal(first.data.content + second.data.content, content)`; :358 suffix=fim | Emoji intact, seven bytes, next=null, code-point offset | Yes |
| KNW-17 end/beyond/empty | tests/mcp-tools.test.ts:360/:372 `assert.deepEqual(...data, {...})` | Empty body/zero bytes, original offset/full hash, no truncation | Yes |
| KNW-18 missing/hidden | tests/mcp-tools.test.ts:385 `assert.rejects(...DOCUMENT_NOT_FOUND && message === ... && !retryable)` | Same precise domain error | Yes |
| KNW-11 expected before lookup | tests/mcp-tools.test.ts:393 `assert.rejects(...KNOWLEDGE_VERSION_MISMATCH && retryable)` | Version mismatch even for absent path | Yes |

Reverse map: U2 assertions map exactly to rows above; A/B/C/D pass, every payload field compared, no weakened/removed tests. Status: Implemented, not Verified.

## T7

Assumptions: stable first-occurrence dedup; validate all selected documents before composing; budget applies only to content UTF-8. Files: knowledge/service.ts, mcp-tools.test.ts and records. Success: literal A,A,B budgets, residual byte reuse, empty documents and atomic error.

Quick gate green: 7 unit tests plus typecheck; 23 integrations retained, 30 tracked total, zero skip.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-12/19/20 prefix, dedup, omitted | tests/mcp-tools.test.ts:437 `assert.deepEqual(omitted, {...})` | Exact envelope/item fields, A once, B omitted, used=1023/max1024, next1023 | Yes |
| KNW-20 residual byte and empty after exhausted | tests/mcp-tools.test.ts:461 `assert.deepEqual(included.data, {...})` | B ASCII fits residual byte, empty included, used=1024, global truncated=true | Yes |
| KNW-19 full order/default | tests/mcp-tools.test.ts:493/:497 paths/content deep equality; :501-505 exact used=1032/max24576/truncated=false/omitted=[]/next=null | Request order, no duplicates, exact full data | Yes |
| KNW-20 zero balance omission | tests/mcp-tools.test.ts:519/:523 exact paths/omitted; :524 used1024; :525 truncated=true | Nonempty omitted, true empty included | Yes |
| KNW-21 failure before partial output | tests/mcp-tools.test.ts:527 `assert.rejects(...DOCUMENT_NOT_FOUND && !retryable)` | Missing/hidden reject whole request | Yes |
| KNW-11 version and one snapshot/request | tests/mcp-tools.test.ts:532 `assert.rejects(...KNOWLEDGE_VERSION_MISMATCH && retryable)`; :539 `assert.equal(fixture.reads(), 5)` | Version checked first, exactly one snapshot each | Yes |

Reverse map: all U3 assertions map to rows above; A/B/C/D pass, every named payload field compared and no speculative assertions. Native two-file test layout preserved. Status: Implemented, not Verified.

## T8

Assumptions: SDK 2.4.0 is kept; official Context7 tools docs consulted for registerTool, strict input handling, structured output and validation. Existing HTTP/node adapters 2.0.2/2.1.2 reused without new API changes. Files: mcp/server.ts, index.ts, http/app.ts, smoke.mjs, both test files, STATE and feature records. Success: exact seven tools, per-operation SDK values/error envelopes, invalid inputs before repository, shared HTTP cache, skill/health isolation.

Build gate green: npm run lint; npm run format:check; npm run typecheck; npm test; npm run build. Final 12 unit + 23 integration = 35 passed; zero failures/skips. Smoke fixture executes existing skill calls and accepts only the exact seven-tool set; full seven calls/prompts remain T10.

Observed fixture flake: T4 success load hit its artificial 100ms deadline under host load. Only private injected test deadline increased to 500ms; production remains 30000ms. Existing timeout<1000ms, four starts/four closes/active=0 and successful retry assertions retained, and integration + full Build rerun green. No weakened/deleted/skipped assertion. A TypeScript `in` operand annotation fixed compilation; no semantic assertion change. Also repaired encoding damage from an earlier shell-to-Python documentation write in AD-003/this log. No functional scope change.

| Criterion / AC | Evidence and assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-01 exact seven and existing outputs | tests/mcp-tools.test.ts:549 `assert.deepEqual(listed.tools.map(...).sort(), [...seven names...])`; tests/core.integration.test.ts:598 `assert.equal(tools.tools.length, 7)` and exact names :599 | Exact set, no extras/missing; old four cases retained | Yes |
| KNW-12 envelope equality and family separation | tests/mcp-tools.test.ts:613-619 common exact field/value assertions; :420 `assert.deepEqual(response.structuredContent, envelope)`; integration :690 no cross-family keys | Exact knowledge source/version/date/integrity, equal JSON text | Yes |
| T8/U1 SDK search | tests/mcp-tools.test.ts:639 `assert.deepEqual(found.data, {...score:3...nextOffset:1})`; :664 page total1/empty; :677 exact version error | Fixed values through actual InMemoryTransport | Yes |
| T8/U2 SDK reading | tests/mcp-tools.test.ts:708/:725 exact deep page fields; :739 exact missing/hidden error | 1023-byte prefix, emoji continuation, same hidden/absent error | Yes |
| T8/U3 SDK context | tests/mcp-tools.test.ts:771 exact context; :796 exact missing error | Stable dedup, B omitted/used1023, no partial failure data | Yes |
| KNW-22 inputs/schema/annotations | tests/mcp-tools.test.ts:832 `assert.deepEqual(Object.keys(tool.inputSchema.properties...).sort(), keys)`; :833 required; :834 strict; :835 annotations; :863 invalid isError; :864 `assert.equal(fixture.reads(), 0)` | Three exact input schemas, all invalid calls rejected before repository | Yes |
| Output enforcement | tests/mcp-tools.test.ts:917 `assert.equal(response.isError, true)`; :918 `assert.equal(response.structuredContent, undefined)` | Broken service success never escapes as valid output | Yes |
| KNW-28 logging | tests/mcp-tools.test.ts:872 exact tool/outcomes; :884 durations/date valid; :885 exact log keys; :892 `assert.doesNotMatch(JSON.stringify(logs), /.../)` | Names/duration/outcomes, no query/path/body/args | Yes |
| KNW-29 isolation/health; process cache | tests/core.integration.test.ts:587/:608 zero knowledge reads before call; :613/:614 exact invalid-index error, followed by old skill calls; :639/:688 `assert.equal(knowledgeReads - readsBefore, 2)`; :648/:649 version/integrity; :679-687 content/hash/context bytes | Two stateless clients share one index+document and all tools retain independent version family | Yes |
| T8 smoke exact set/regression | tests/core.integration.test.ts:476/:478 `assert.throws(.../exatamente as sete Tools/)` includes full set+extra; existing HTTP smoke success fields :700+ | Missing and extra sets rejected; current smoke continues functioning | Yes |

Reverse map: new SDK tests map to T8/U1-U4; HTTP additions to I6/KNW-01/12/29; output rejection to U4; fixture deadline change to KNW-35 determinism. Existing skill/host/smoke assertions preserved, only explicit cardinality 4->7 updated under KNW-01. A/B/C/D pass: actual client/server transports, exact payload values, output failure, no shallow count-only proof for data. Exactly two test files. No SPEC_DEVIATION in behavior. Status: T1..T8 Implemented; feature Implementing, not Verified.

## Handoff to batch 2

Public signatures: `createMcpServer(service: SkillsService, knowledge: KnowledgeService, logger?: ToolLogger): McpServer`; `createHttpApplication(config: Config, service: SkillsService, logger?: ToolLogger, knowledge?: KnowledgeService): HttpApplication`. Its default knowledge service is created once per application outside request handlers. index.ts explicitly creates one shared instance.

KnowledgeService consumes `KnowledgeReader { indexUrl: URL; getSnapshot(): Promise<KnowledgeSnapshot> }`. Methods: `searchKnowledge(SearchKnowledgeInput)`, `getDocument(GetKnowledgeDocumentInput)`, `getContext(GetKnowledgeContextInput)`. All inputs are validated using exported strict schemas in knowledge/schema.ts before snapshot access. All return KnowledgeSuccess<T>. Output schemas currently live in mcp/server.ts; T9 may extract descriptors/shared schemas as planned. No command catalog/prompts yet. No push/deploy, Docker/UAT, commands:export/check or independent validation performed by batch 1.

Evidence line numbers above refer to the task's assertion locations when recorded; earlier task records can be located at their atomic commits if later additions shifted lines. Subsequent verifier must rederive current coverage independently.

## T9

Assumptions: seven pure prompt preparations, not tool executions. SDK 2.4.0 Context7 confirms registerPrompt and ProtocolError/ProtocolErrorCode; no v1 McpError. Files: mcp/command-catalog.ts, prompts.ts, server.ts, existing two tests, feature records. Success: ordered prompt arguments, shared strict schemas, typed/defaulted tool input, zero upstream, exact -32602.

Build gate: lint, format:check, typecheck, npm test and build passed. 14 unit + 23 integration = 37 passed, zero skipped. Initial red tests exposed JSON Schema output-vs-input default semantics; commandData now explicitly exports io=input. Initial fixture expected values omitted Zod defaults, corrected to normative schema defaults before green. No pre-existing assertion weakened.

| Criterion / AC | Evidence + assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-23 ordered seven prompts | tests/mcp-tools.test.ts:1120 `assert.deepEqual(prompts.map(({ name }) => name), names)`; :1128 ordered name/required pairs | Seven literal names, exact ordered fields | Yes |
| KNW-36 single input schemas | tests/mcp-tools.test.ts:1135 `assert.deepEqual(schema, tools.find(...).inputSchema)` | Exported catalog schema equals advertised tool schema | Yes |
| KNW-24 typed instruction | tests/mcp-tools.test.ts:1139-1160 `assert.equal(prompt.messages.length, 1)` / role=user/type=text / `text.includes(...JSON.stringify(typed))` and essential instruction fragments | Exact tool and seven literal argument objects including defaults, no client server ID | Yes |
| KNW-25 purity | tests/mcp-tools.test.ts:1166-1169 `assert.equal(knowledge.reads(), 0)` / snapshotReads / readCount / logs=[] | No reads or tool handlers | Yes |
| U5 invalid args | tests/mcp-tools.test.ts:1196-1200 `assert.rejects(... error.code === -32602)` | Unknown fields, empty required, numeric grammar/ranges, malformed paths rejected | Yes |
| I6 real HTTP prompt | tests/core.integration.test.ts:609-626 exact names, user/text and typed query/limit/offset, `assert.equal(catalogReads, 0)` and knowledgeReads=0 | Stateless transport has pure prompts | Yes |

Reverse map: all new U5 assertions map to KNW-23/24/25/36 and listed command edge cases; I6 to HTTP pure discovery. A/B/C/D pass: exact typed payloads, full schema equality, named instruction values, protocol errors and no reads. Two native test files retained. Status: Implemented, not Verified.

## T10

Assumptions: fixture/live retain existing CLI forms; IRunner is a known published query, no fixed live hash. Files: scripts/smoke.mjs, core.integration.test.ts and records. Success: exact seven tools/prompts, all seven real calls, prompt preparations, independent version-family checks and expectedContentVersion chaining.

Full gate passed: npm test (14 unit + 24 integration = 38 passed, zero skip) and typecheck. HTTP fixture runs the actual smoke utility and all seven tools plus seven prompts/get; version families deliberately differ.

| Criterion / AC | Evidence + assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-31 exact discovery | tests/core.integration.test.ts:481 `assert.throws(...validateToolSet...)`; :532/:536 `assert.throws(...validatePromptSet...)` | Both missing and extra sets reject | Yes |
| KNW-31 envelopes | tests/core.integration.test.ts:499-515 original divergent tool case; :561-587 knowledge deep equality and throws on text divergence/integrity/family/invalid version | Explicit knowledge and skills envelopes, no mixed families | Yes |
| KNW-31 snapshots separate | tests/core.integration.test.ts:542 `assert.doesNotThrow(...validateVersions(skills, knowledge))`; :544/:548 `assert.throws(...)` | Different family versions pass; inconsistency within either fails | Yes |
| KNW-31 HTTP seven calls/prompts | tests/core.integration.test.ts:798-805 `assert.equal(smokeResult.tools.length, 7)` / contentVersion exact / catalogVersion != contentVersion / prompts=tools / document runner path | Real fixture result has both versions, selected document and exact discovery | Yes |

Reverse map: added I7 assertions map only to KNW-31/KNW-02 and the listed smoke error cases. A/B/C/D pass; existing exact cardinalities and skill checks preserved. Status: Implemented, not Verified.

## T11

Assumptions: source catalog owns wrappers, original TDD skills remain remote. Files: scripts/export-commands.mjs, package.json, .prettierignore, integrations outputs, core.integration.test.ts and records. Success: deterministic 44 files (43 artifacts plus manifest), seven literal mappings for each harness, read-only drift check and no personal configuration write.

Skill-creator applied: minimal frontmatter name/description, self-contained MCP wrappers, no extra resources/metadata/install. All 28 SKILL.md packages passed quick_validate.py. Context7 confirms OpenCode current plural commands + template/$ARGUMENTS versus V1 singular command, Claude .claude/skills and /skill-name, Antigravity .agents/skills and /skill-name. Official OpenAI build-skills/custom-prompts pages fetched: Agent Skills primary; /prompts: compatibility deprecated and opt-in. Structural evidence does not claim installed-client runtime.

Build + commands:check passed: lint, format:check, typecheck, npm test, build; 14 unit + 25 integration = 39 passed, zero skip. integrations excluded from Prettier because generator UTF-8/LF bytes and commands:check are authoritative; generated JSON is still readable two-space JSON. Exporter rejects output symlinks, preserves unexpected files and only writes its known outputs.

| Criterion / AC | Evidence + assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-36/37 seven mappings and schemas | tests/core.integration.test.ts:1459-1494 `assert.equal(manifest.formatVersion, 1)` / literal tool list / alias/id/prompt tuples / ordered args and schema properties | Exact seven names and original schemas, no renderer-derived expectations | Yes |
| KNW-37 all adapters | tests/core.integration.test.ts:1495-1529 startsWith name/description; each essential instruction fragment; codex /prompts namespace+deprecated; OpenCode only commands, seven IDs+$ARGUMENTS | Four harnesses + portable, exact tool target/args/response constraints | Yes |
| Manifest integrity/order | tests/core.integration.test.ts:1464 `assert.equal(manifest.commandCatalogSha256, digest(JSON.stringify(manifest.commands)))`; :1465 count43; :1466 sorted; :1476 artifact sha equals digest | Data-only stable digest and path order, 43 referenced files | Yes |
| No shell/personal data | tests/core.integration.test.ts:1478-1482 doesNotMatch shell patterns/personal path; :1556 outside sentinel=untouched | Wrappers contain no executable substitutions or secrets/host paths | Yes |
| Idempotence/check read-only | tests/core.integration.test.ts:1530-1537 repeat export byte equality, check mtime unchanged | Identical all bytes; successful check writes nothing | Yes |
| KNW-38 missing/changed/extra | tests/core.integration.test.ts:1545 `assert.equal(failed.code, 1)`; :1551 path list; :1552-1556 drift/ENOENT/foreign/manifest/sentinel unchanged | Exit1 with each divergent path and no writes/deletions | Yes |

Reverse map: I8 assertions map to KNW-27/36/37/38 and commands.md listed contract; no third test file. A/B/C/D pass: literals independent of renderer, precise target tool/schema/namespace, checks on bytes and changed state. Status: Implemented; OpenCode/Codex operational ACs continue T12. Not Verified.

## T12

Assumptions: mandatory UAT uses installed clients, an isolated temporary consumer, and local Docker only. No push/deploy, profile changes, or remote TDD skill copies. Files: README.md, uat-receipts.json, STATE and feature status/traceability records. Success: documented seven tools/limits/versions/install paths, actual command-driven model calls on OpenCode/Codex, live container smoke, honest optional-client matrix.

Operations passed on 2026-11-27: npm run docker:rebuild built image manifest sha256:a320f32624f979d8aa7d8bfbb1f22048c0bc632df38c4b281aab9572f54709d0 and container 02df0d2c177d5fe9f2137c1ed51c81c8fc848fdf24f481da1e4d7d2e962bf913. Docker inspect: running|healthy|node, bind 127.0.0.1:3100:3000. Integrated smoke live passed seven calls and seven prompt preparations; catalogVersion f94e57592e00b8db092874144cfd5c6427be3dabef0ec5c4c935626930d9bfb0, contentVersion 2e4d7f19eecfe5ef8656f543b9293e0b56bb4766f4a387e0eebf58e60b9da9fd. No server-internal operations.

Codex CLI 0.172.0, gpt-6.1-sol/medium: exec --ephemeral --ignore-user-config, read-only, inline -c remote MCP URL, temporary .agents/skills wrappers. Explicit $tdd-erp-list-skills and $tdd-erp-search-knowledge invocations followed by document/context wrappers generated four completed mcp_tool_call events and ok=true envelopes. Exit0; no shell/web fetch fallback for answers. One unrelated personal skill reported invalid YAML discovery; required behavior succeeded and no personal file was modified.

OpenCode 2.3.0, openai/gpt-6.1-sol: private server port41237 with OPENCODE_CONFIG pointing to temporary opencode.json, existing provider authentication reused. Effective discovery included seven tdd-erp4g MCP prompts and seven tdd-erp local aliases. session.command (the harness command engine) invoked tdd-erp4g:list_skills, tdd-erp4g:search_knowledge IRunner, then tdd-erp:get_knowledge_document/get_knowledge_context with JSON. Each command produced model execute metadata toolCalls with the exact TDD tool, completed status and ok=true result. Document/context used expectedContentVersion and returned units/p39-tdd-run-irunner.md, 5457 bytes complete, no omitted paths. Engine invocation is proved; visual slash-menu UI is not claimed. Codex CLI explicit skills are proved; IDE selector UI is not claimed.

Sanitized receipts in uat-receipts.json were derived directly from raw client event/message logs. They retain arguments, status, result/source/version metadata and raw SHA-256, without credentials or copied Markdown bodies. Raw logs remain only in the temporary consumer. No home/global wrapper installation. Test/SDD source folders in the portal were read-only.

Optional clients: Claude Code CLI/app absent from inventory. Antigravity UI installed/running; no isolated authenticated MCP consumer was tested. Optional Computer Use state capture stalled and was interrupted; no action entered the personal workspace and no runtime compatibility claim is made. Generated exports and structural coverage for both remain green. Required clients had already completed before that optional inspection.

| Criterion / AC | Evidence and observed assertion | Expected | Covered |
| --- | --- | --- | --- |
| KNW-32 Docker live | uat-receipts.json:4 docker command/exit0, state healthy, user node, loopback bind and smoke ok=true/tools7/prompts7 | Local rebuilt image accepts all tools/prompts | Yes |
| KNW-26/27/33 Codex shortcuts and tools | uat-receipts.json:21 codex version/invocation/exit0; :32 calls with status=completed and result.ok=true for all four names | Explicit skills cause actual MCP calls; coherent versions | Yes |
| KNW-26/33 OpenCode command engine | uat-receipts.json:116 opencode commands/discovery; :147 calls exact names/input/status and result values | Prompts/aliases cause model calls to all three new tools plus list | Yes |
| Version/path/bytes payloads | uat-receipts.json:64 document and :84 context, corresponding OpenCode calls | expected version chained, selected path, 5457/5457 bytes, no truncation/omissions | Yes |
| KNW-33 client availability honesty | uat-receipts.json uiObserved=false and optionalClients; README matrix | No UI/absent-client runtime claim | Yes |
| KNW-26/27 install/use docs | README Prompts e comandos portaveis and local evidence matrix | Per-client destinations, namespaces, opt-in deprecated compatibility and explicit installation | Yes |

Reverse map: operational receipts map exactly to KNW-26/27/32/33 and required UAT; README changes to those and already implemented tool contracts. A/B/C/D pass: actual model calls plus success payloads, not SDK-only substitution; optional UI limitation explicit. Exactly two test files; no test added/removed/skipped in T12. No behavior SPEC_DEVIATION. Core complete locally; independent verification remains pending.

Final T12 Build gate passed: lint, format:check, typecheck, npm test (14 unit + 25 integration = 39 passed, zero failed/skipped), build and commands:check (44 files). Docker/mandatory UAT were not repeated after their successful receipts.

## Independent verification and closure

Independent agent knowledge_verifier returned PASS on 2026-11-27 over 9614c34..df60610. validation.md records evidence for all 38 criteria, 39 passing tests and five behavior mutations killed (5/5), with original sources unchanged. Raw Codex/OpenCode receipt hashes were independently confirmed. Requirements and feature status are now Verified; this closing commit includes the independent report and status updates together.

No implementation, tests, Docker rebuild or UAT were repeated for this documentation-only closure. Checks: validate_spec.py, validate_tasks.py, validate_state.py and git diff --check. Claude Code/Antigravity runtime remains unverified; OpenCode command engine and Codex CLI calls are proved without visual UI claims. Sensor scratch residue remains isolated under TEMP as described by the verifier, outside the delivered implementation. No push/deploy.
