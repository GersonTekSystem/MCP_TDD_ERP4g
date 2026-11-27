# Execu??o knowledge-tools

Implementing. Commits locais; sem push, deploy ou altera??o do portal. Valida??o independente reservada ao verificador ap?s T12.

## Reconcilia??o e baseline

Planejamento e3fb671; merge local d2e0fca de origin/master 9614c34. STATE conciliou AD-002 e preservou handoff hist?rico. Constitui??o 1.1.0, Jenkinsfile e ALLOWED_HOSTS preservados. Baseline real: npm test, 4 unit?rios + 17 integra??o = 21, todos pass, zero skip.

## T1

Assumptions: adotar defaults aprovados; pr?ximo ID AD-003 e versão 1.2.0 livres. Files: CONSTITUTION.md, STATE e status/rastreabilidade SDD. Success: revis?o dos seis pontos da emenda e validadores documentais.

Emenda explicita miss?o, escopo hist?rico, sete tools/prompts, wrappers gerados, vers?es distintas e integridade agregada. AD-002 e princ?pio 7 preservados. Nenhuma altera??o funcional. Gate: validate_spec/validate_tasks, zero erros (aviso esperado T1 sem testes); git diff --check verde. Contagem baseline 21.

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
