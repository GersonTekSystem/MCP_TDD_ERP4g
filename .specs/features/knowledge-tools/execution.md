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
