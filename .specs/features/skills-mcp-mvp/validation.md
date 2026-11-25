# Skills MCP MVP Validation

**Date**: 2026-11-25  
**Spec**: `.specs/features/skills-mcp-mvp/spec.md`  
**Diff range**: `7bf2c62..c716ba3`  
**Verifier**: independent sub-agent, third and final TLC cycle

---

## Task Completion

| Tasks | Status | Notes |
| --- | --- | --- |
| T1-T8 | Done | TypeScript core, catalog, Tools and stateless Streamable HTTP implemented. |
| T9 | Done | Multi-stage image verified as non-root with production dependencies only. |
| T10 | Done | Official-client smoke exercises all four Tools. |
| T11 | Done | Reproducible Docker, connection and troubleshooting guide present. |

All eleven tasks are marked `Done` in `.specs/features/skills-mcp-mvp/tasks.md`; no task is blocked or partial.

## Spec-Anchored Acceptance Criteria

| Requirement | Spec-defined outcome and evidence | Result |
| --- | --- | --- |
| MCP-01 | Quality gate exits zero under Node 24/strict TypeScript; cycle-2 Build gate passed and `package.json:10` defines the build entry point. | PASS |
| MCP-02 | Invalid configuration is rejected before listen; `tests/core.integration.test.ts:112` uses `assert.throws` over invalid bounded values and `tests/core.integration.test.ts:128` rejects invalid origins. | PASS |
| MCP-03 | Exactly four named Tools with schemas; `tests/mcp-tools.test.ts:142` deep-compares names and `:148-149` assert input/output schemas. | PASS |
| MCP-04 | Filtered, ordered pagination; `tests/mcp-tools.test.ts:153`, `:171` and `:179` deep-compare the precise result pages. | PASS |
| MCP-05 | Full SKILL.md and declared support metadata; `tests/mcp-tools.test.ts:205-207` assert content, support path and download descriptor. | PASS |
| MCP-06 | Only the requested text/binary support file; `tests/mcp-tools.test.ts:237-245` assert both exact representations. | PASS |
| MCP-07 | Verified AGENTS.md with provenance; `tests/mcp-tools.test.ts:303-305` assert content, hash and catalog version. | PASS |
| MCP-08 | Stable absence errors without content fetch; `tests/mcp-tools.test.ts:215-216` and `:270-278` assert codes and unchanged read count. | PASS |
| MCP-09 | Invalid Tool inputs fail before origin access; `tests/mcp-tools.test.ts:195-197`, `:223-224` and `:284-285` assert MCP error and unchanged read count. | PASS |
| MCP-10 | Invalid/ambiguous catalogs are rejected; `tests/core.integration.test.ts:157-205` applies `assert.throws` to the material invalid variants. | PASS |
| MCP-11 | Success includes snapshot provenance; `tests/mcp-tools.test.ts:152` and `:305` assert source URL and catalog version. | PASS |
| MCP-12 | SHA mismatch returns `INTEGRITY_MISMATCH`; `tests/core.integration.test.ts:358-364` asserts rejection and subsequent reload. | PASS |
| MCP-13 | Declared-size mismatch returns `INTEGRITY_MISMATCH`; `tests/core.integration.test.ts:367-379` asserts rejection while accepting a valid empty file. | PASS |
| MCP-14 | Invalid UTF-8 returns `CONTENT_ENCODING_INVALID`; `tests/mcp-tools.test.ts:261` asserts the exact code. | PASS |
| MCP-15 | Traversal/cross-origin destinations invalidate the catalog; `tests/core.integration.test.ts:157-205` asserts rejection of the complete invalid matrix. | PASS |
| MCP-16 | Redirects are not followed; `tests/core.integration.test.ts:274-280` asserts rejection and zero destination hits. | PASS |
| MCP-17 | End-to-end timeout aborts origin reads; `tests/core.integration.test.ts:288` asserts the bounded-client rejection case. | PASS |
| MCP-18 | Index/file byte limits reject oversized bodies; `tests/core.integration.test.ts:261-288` covers exact-boundary success and over-limit rejection. | PASS |
| MCP-19 | Network/HTTP failures expose stable service errors; `src/catalog/fetch.ts:21-25` and `:67-69` map redirect, HTTP, timeout and unavailable outcomes, exercised at `tests/core.integration.test.ts:274-288`. | PASS |
| MCP-20 | Unexpired snapshot is reused; `tests/core.integration.test.ts:338-339` asserts object identity and unchanged index-read count. | PASS |
| MCP-21 | Concurrent misses share one load; `tests/core.integration.test.ts:333-335` asserts ten requests produce one index read and one version. | PASS |
| MCP-22 | Failed renewal does not serve stale data; `tests/core.integration.test.ts:343-350` asserts renewal rejection, new read and new snapshot. | PASS |
| MCP-23 | A call retains its captured snapshot; `tests/core.integration.test.ts:425-438` proves old/new versions remain isolated. | PASS |
| MCP-24 | Mismatch invalidates only the corresponding snapshot; `tests/core.integration.test.ts:428-433` asserts the newer snapshot remains current with no reload. | PASS |
| MCP-25 | Catalog operations are read-only; `src/skills/service.ts:62-175` only resolves and returns verified bytes and contains no install, execution or filesystem-write path. | PASS |
| MCP-26 | Official clients use stateless Streamable HTTP; `tests/core.integration.test.ts:545-563` connects two transports and asserts both session IDs are undefined. | PASS |
| MCP-27 | MCP success/error envelopes remain equivalent; `tests/mcp-tools.test.ts:128-135` asserts error flag, text block and exact structured content. | PASS |
| MCP-28 | `/health` returns exact process state without catalog access; `tests/core.integration.test.ts:531` deep-compares the payload and `:542` asserts zero reads. | PASS |
| MCP-29 | Exact allowed Origin passes and other/null origins return 403; `tests/core.integration.test.ts:535-542` asserts the statuses and zero reads. | PASS |
| MCP-30 | Stop drains in-flight work and closes within ten seconds; `tests/core.integration.test.ts:583-585` asserts completed call, elapsed bound and closed health endpoint. | PASS |
| MCP-31 | One redacted structured log per Tool call; `tests/mcp-tools.test.ts:290-296` asserts outcomes, timestamps, durations and absence of remote content/paths. | PASS |
| MCP-32 | Container runs compiled runtime as non-root; `Dockerfile:25-34` copies production artifacts, selects `USER node`, defines healthcheck and starts compiled JS. Cycle-2 Docker inspection passed. | PASS |
| MCP-33 | Host publishing is loopback-only; `README.md:21-26` documents and explains `127.0.0.1:3000:3000`. | PASS |
| MCP-34 | Standard suite is portal-independent; `README.md:94` identifies the two controlled-fixture test files and confines public access to live smoke. | PASS |
| MCP-35 | Smoke requires all four Tools and valid results; `tests/core.integration.test.ts:570-574` asserts success, selected skill/file, four Tools and SHA-256 catalog version. | PASS |
| MCP-36 | Reproducible operations and limitation are documented; `README.md:16-116` covers image, run, client URL, separate domains, configuration, tests, native run and diagnosis. | PASS |

**Status**: 36/36 acceptance criteria match their specified outcomes; zero spec-precision gaps.

## Discrimination Sensor

The sensor ran in detached worktree `MCP_TDD_ERP4g_verifier_scratch_3`. Its `node_modules` was a temporary junction to the real repository dependencies. No package installation or dependency copy occurred. Each mutation was restored before the next one.

| Mutation | File:line | Exact fault | Targeted command and observed failure | Killed? |
| --- | --- | --- | --- | --- |
| 1 | `src/catalog/repository.ts:67` | SHA comparison changed from `!==` to `===`. | `npm run test:integration`: exit 1; 11 total, 8 passed, 3 failed (valid integrity read, old-snapshot mismatch, HTTP MCP flow). | Yes |
| 2 | `src/catalog/repository.ts:45` | TTL condition changed to return any current snapshot, including expired snapshots. | `npm run test:integration`: exit 1; 11 total, 9 passed, 2 failed (renewal/invalidation and old/new snapshot isolation). | Yes |
| 3 | `src/mcp/server.ts:204` | `catalogFilePathSchema` replaced by unrestricted `z.string().min(1).max(240)`. | `npm run test:unit`: exit 1 during strict build with TS6133 because the shared path schema became unused; invalid-path contract cannot be removed without failing the gate. | Yes |

**Sensor depth**: lightweight, three targeted data-integrity/input-boundary mutations.  
**Result**: 3/3 killed - PASS.

The junction and scratch worktree were removed after absolute-path and reparse-point checks. The real worktree status after cleanup exactly matched the empty baseline, and `git worktree list --porcelain` contained only the real checkout.

## Gate and Container Evidence

Cycle 2 already completed the mandatory gates and static review; this final cycle was explicitly scoped to the discrimination sensor and conclusion.

- **Build gate**: `npm run lint; npm run format:check; npm run typecheck; npm test; npm run build` - PASS.
- **Automated tests**: 15 passed (4 unit + 11 integration), 0 failed, 0 skipped.
- **Docker gate**: image `mcp-tdd-erp4g:dev`, ID `sha256:26290aaea817b9c6406f2602ef4c6d03766790c64a25f8c1bcc39acf359c980c` - PASS.
- **Container assertions**: `USER node`, production-only runtime, no tests/TypeScript in final layer, `/health` 200, exactly four Tools through the official client, SIGTERM exit 0.
- **Live smoke**: `npm run smoke -- http://127.0.0.1:3100/mcp live` called all four Tools against `https://tdd-erp.teksystem.com.br/skills/index.json`, selected `consultar-docs-tdd`, returned a SHA-256 catalog version and exited 0.
- **Test-count baseline**: 0 product tests before the feature; 15 after it; delta +15. The requested two test files are preserved.

## Code Quality and Edge Cases

| Check | Evidence | Result |
| --- | --- | --- |
| Minimum/surgical scope | Diff implements catalog reads, four Tools, HTTP adapter, Docker and required documentation only. | PASS |
| Spec-anchored assertions | The table above maps every MCP-01..MCP-36 criterion to exact assertions or static runtime evidence. | PASS |
| Domain and route coverage | `tests/mcp-tools.test.ts:139-305` covers each Tool; `tests/core.integration.test.ts:73-585` covers config, catalog, origin, cache, HTTP, smoke and shutdown. | PASS |
| No unclaimed tests | All 15 cases map to requirements, edge cases or task Done-when criteria in the test plan. | PASS |
| Project guidelines | `CONSTITUTION.md` and `AGENTS.md` followed; exactly two test files and read-only remote provisioning retained. | PASS |

Material edge cases verified: empty catalog, duplicate/unsafe manifest entries, HTTP redirect/timeout/size/status failures, zero-byte files, UTF-8 failure, missing skill/file without fetch, TTL zero and expired renewal, concurrent single-flight, old/new snapshot race, malformed Tool path, missing/extra smoke Tools, structured/text envelope disagreement, forbidden/null Origin, two stateless clients and shutdown during an in-flight request.

## Requirement Traceability Update

All MCP-01 through MCP-36 requirements move from `Implemented` to **Verified** by this report. No fix plan or project lesson is required because the final cycle has no surviving mutant, uncovered criterion, failed gate or spec-precision gap.

## Summary

**Overall**: PASS - Ready.  
**Spec-anchored check**: 36/36 matched, 0 precision gaps.  
**Gate**: 15 passed, 0 failed, 0 skipped; Docker and live smoke passed in cycle 2.  
**Sensor**: 3/3 mutations killed.  
**Issues found**: none.
