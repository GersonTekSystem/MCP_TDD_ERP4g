# Deploy Servidor Interno Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: inline em `.specs/features/deploy-servidor-interno/spec.md` (escopo Medium)
**Status**: In Progress
**Approved**: 2026-11-26 - user: "Aprovo as tarefas"
**Build**: `npm run build; npm run typecheck; npm run lint; npm run format:check`
**Run integration**: `npm run build --silent && node --test --test-reporter=spec dist/tests/core.integration.test.js`

---

## Test Coverage Matrix

> Gerada do código, das diretrizes do projeto e da spec; confirmar antes de executar. Diretrizes encontradas:
> - `AGENTS.md`: os testes comprovam resultados da spec com fixtures controladas e cliente MCP real.
> - `CONSTITUTION.md`, princípio 8.
> - `.specs/features/skills-mcp-mvp/tasks.md`: existem exatamente dois arquivos de teste; configuração e HTTP ficam em `tests/core.integration.test.ts`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Core: configuração (`src/config.ts`) | integration | 1:1 com HOST-05, mais a normalização em minúsculas e os itens vazios ignorados | `tests/core.integration.test.ts` | `npm run test:integration` |
| Core: HTTP (`src/http/app.ts`) | integration | 1:1 com HOST-01 a HOST-04 e HOST-06, incluindo o 403 com `-32000` e `Invalid Host: <hostname>`, e o hostname aceito em outra porta | `tests/core.integration.test.ts` | `npm run test:integration` |
| Deploy (`scripts/deploy-interno.sh`, `Jenkinsfile`) | none (walk) | Observado no SRV15VM e no Jenkins (DEPLOY-01 a 09); o shell e o pipeline não têm runner de teste no projeto | `scripts/`, raiz | walk |
| Documentação (`README.md`, `.env.example`, `CONSTITUTION.md`, `AGENTS.md`) | none | Gate Build (`format:check`); DOC-01 por walk | raiz | build gate only |

## Gate Check Commands

> Gerados de `package.json` e dos gates da feature do MVP; confirmar antes de executar.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Quick | Só testes unitários | `npm run typecheck && npm run test:unit` |
| Full | Tarefas com testes de integração | `npm run typecheck && npm test` |
| Build | Fim de fase e tarefas sem teste | `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build` |

---

## Execution Plan

Phases are ordered and run sequentially - each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Hosts configuráveis

```
T1 → T2 → T3
```

### Phase 2: Deploy no servidor interno

```
T4 → T5
```

### Phase 3: Documentação e emenda

```
T6 → T7 → T8
```

---

## Task Breakdown

### T1: Ler e validar `ALLOWED_HOSTS` na configuração

**What**: Adicionar `allowedHosts: string[]` ao `Config`, com o loopback sempre incluído, os hostnames de `ALLOWED_HOSTS` normalizados por `URL` e os itens inválidos recusados.
**Where**: `src/config.ts`
**Depends on**: None
**Reuses**: padrão de `ALLOWED_ORIGINS` e `invalid()` em `src/config.ts`
**Requirement**: HOST-05

**Done when**:

- [x] `loadConfig({})` devolve `allowedHosts: ['127.0.0.1', 'localhost', '[::1]']`.
- [x] `loadConfig({ ALLOWED_HOSTS: 'SRV.Exemplo, ,192.168.254.230' })` devolve o loopback mais `srv.exemplo` e `192.168.254.230`.
- [x] Item com porta, esquema, caminho, credenciais ou `*` falha com `Configuração inválida: ALLOWED_HOSTS`.
- [x] Os testes existentes que montam `Config` recebem o campo novo, sem enfraquecer nenhuma asserção.
- [x] Gate check passes: `npm run typecheck && npm test`
- [x] Test count: 12 integração e 4 unitários passam (eram 11 e 4).

**Tests**: integration
**Gate**: full

**Commit**: `feat(config): read allowed hosts from ALLOWED_HOSTS`

---

### T2: Usar os hosts configurados no app HTTP

**What**: Trocar a lista fixa de `allowedHosts` em `createMcpExpressApp` por `config.allowedHosts`.
**Where**: `src/http/app.ts`
**Depends on**: T1
**Reuses**: `createMcpExpressApp` de `@modelcontextprotocol/express` 2.0.2
**Requirement**: HOST-01, HOST-02, HOST-03, HOST-04, HOST-06

**Done when**:

- [x] Sem `ALLOWED_HOSTS`, `Host: 192.168.254.230:3100` recebe 403 com `{"jsonrpc":"2.0","error":{"code":-32000,"message":"Invalid Host: 192.168.254.230"},"id":null}`.
- [x] Com `ALLOWED_HOSTS=192.168.254.230`, `GET /health` com `Host: 192.168.254.230:3100` e com `Host: 192.168.254.230:9999` responde 200 `{"status":"ok"}`.
- [x] Com `ALLOWED_HOSTS` definida, `127.0.0.1:3000`, `localhost` e `[::1]:3000` continuam com 200.
- [x] Com `ALLOWED_HOSTS` definida, `outro.exemplo:3100` recebe 403 com `Invalid Host: outro.exemplo`.
- [x] Sem `HOST`, o servidor escuta em `127.0.0.1`.
- [x] Gate check passes: `npm run typecheck && npm test`
- [x] Test count: 17 integração e 4 unitários passam.

**Tests**: integration
**Gate**: full

**Commit**: `feat(http): accept configured hosts in host validation`

---

### T3: Documentar `ALLOWED_HOSTS` no `.env.example`

**What**: Acrescentar `ALLOWED_HOSTS=` ao `.env.example`.
**Where**: `.env.example`
**Depends on**: T2
**Reuses**: formato das variáveis existentes
**Requirement**: HOST-05

**Done when**:

- [x] `.env.example` lista `ALLOWED_HOSTS=` vazio, mantendo o loopback como padrão.
- [x] Gate check passes: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `docs(config): list ALLOWED_HOSTS in env example`

---

### T4: Script de deploy no servidor interno

**What**: Criar `scripts/deploy-interno.sh`, que:
- recria o container `mcp-tdd-erp4g` a partir de uma imagem candidata, com `--restart always`, `-p 3100:3000`, `ALLOWED_HOSTS=192.168.254.230`, `CATALOG_BASE_URL=https://tdd-erp.teksystem.com.br/`, `--memory 256m` e logs json-file `max-size=10m`/`max-file=3`;
- espera `healthy` por até 60 s;
- se a nova versão não ficar saudável, volta para a imagem anterior e sai com código diferente de zero.

**Where**: `scripts/deploy-interno.sh`
**Depends on**: None
**Reuses**: comandos do roteiro Docker do README e o `HEALTHCHECK` do Dockerfile
**Requirement**: DEPLOY-01, DEPLOY-02, DEPLOY-03, DEPLOY-04, DEPLOY-06

**Done when**:

- [x] `sh -n scripts/deploy-interno.sh` não acusa erro.
- [x] Sucesso: tagueia a candidata como `mcp-tdd-erp4g:atual` e a imagem anterior como `mcp-tdd-erp4g:anterior`, e sai com 0.
- [x] Falha de saúde: imprime as últimas linhas do log, recria o container com a imagem anterior (se houver) e sai com 1.
- [x] Gate check passes: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(deploy): add internal server deploy script`

---

### T5: Pipeline Jenkins

**What**: Criar o `Jenkinsfile` com os estágios:
- Testes, em todas as branches, no agente `node:24.11.1-bookworm-slim`: `npm ci`, `lint`, `format:check`, `typecheck` e `test`;
- Imagem, Deploy e Smoke, só na `master`: `docker build -t mcp-tdd-erp4g:candidata`, `scripts/deploy-interno.sh` e `node scripts/smoke.mjs http://192.168.254.230:3100/mcp live`;
- além de `disableConcurrentBuilds()`.

**Where**: `Jenkinsfile`
**Depends on**: T4
**Reuses**: `scripts/deploy-interno.sh` e `scripts/smoke.mjs`
**Requirement**: DEPLOY-07, DEPLOY-08, DEPLOY-09

**Done when**:

- [x] Os estágios Imagem, Deploy e Smoke têm `when { branch 'master' }`; o de Testes roda sempre.
- [x] A imagem recebe o label `org.opencontainers.image.revision=$GIT_COMMIT`.
- [x] Gate check passes: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `ci(jenkins): test branches and deploy master to the internal server`

---

### T6: Seção "Servidor interno" no README

**What**: Fazer três mudanças no README:
- acrescentar `ALLOWED_HOSTS` à tabela de variáveis;
- criar a seção "Servidor interno", com o endereço, os comandos do Claude Code, Codex e OpenCode, o fluxo do pipeline e o rollback manual;
- ajustar a frase sobre publicação externa.

**Where**: `README.md`
**Depends on**: None
**Reuses**: seções "Conectar ao Codex" e "Catálogo e configuração"
**Requirement**: DOC-01

**Done when**:

- [x] A seção traz `claude mcp add --transport http tdd-erp4g http://192.168.254.230:3100/mcp`.
- [x] O roteiro local (`docker:rebuild`, `127.0.0.1:3100`) continua igual.
- [x] Gate check passes: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `docs(readme): document the internal server`

---

### T7: Emendar o princípio 7 da constituição

**What**: Atualizar a `CONSTITUTION.md` para a versão 1.1.0. O princípio 7 passa a dizer que o local continua só em loopback e que o servidor interno é publicado pelo Jenkinsfile a cada commit na `master` (AD-002).
**Where**: `CONSTITUTION.md`
**Depends on**: T6
**Reuses**: texto atual do princípio 7
**Requirement**: AD-002

**Done when**:

- [x] Versão documental 1.1.0, com a data de 2026-11-26.
- [x] O princípio 7 cita AD-002 e mantém "sem .gitlab-ci.yml, Runner ou registry".
- [x] Gate check passes: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `docs(constitution): allow internal server deploy (AD-002)`

---

### T8: Emendar o AGENTS.md

**What**: Duas mudanças no `AGENTS.md`:
- trocar a proibição de deploy por "deploy só pelo Jenkinsfile no servidor interno (AD-002)";
- apontar a feature `deploy-servidor-interno`.

**Where**: `AGENTS.md`
**Depends on**: T7
**Reuses**: texto atual
**Requirement**: AD-002

**Done when**:

- [x] O AGENTS.md continua proibindo `.gitlab-ci.yml`, alterar o portal e instalar skills no host.
- [x] Gate check passes: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `docs(agents): point to the internal server deploy feature`

---

## Checks

**C1** - Sem `ALLOWED_HOSTS`, um `Host` fora do loopback recebe 403 com `-32000` e `Invalid Host: <hostname>` (HOST-01, AC 1)
Proof: run integration | ✔ host: sem ALLOWED_HOSTS só o loopback é aceito

**C2** - Com `ALLOWED_HOSTS=192.168.254.230`, `/health` com `Host: 192.168.254.230:3100` responde 200 `{"status":"ok"}` (HOST-02, AC 2)
Proof: run integration | ✔ host: hostname de ALLOWED_HOSTS é aceito em qualquer porta

**C3** - Com `ALLOWED_HOSTS` definida, `127.0.0.1`, `localhost` e `[::1]` continuam com 200 (HOST-03, AC 3)
Proof: run integration | ✔ host: loopback continua aceito com ALLOWED_HOSTS definida

**C4** - Com `ALLOWED_HOSTS` definida, um hostname fora da lista recebe 403 `Invalid Host: <hostname>` (HOST-04, AC 4)
Proof: run integration | ✔ host: hostname fora de ALLOWED_HOSTS recebe 403

**C5** - Item de `ALLOWED_HOSTS` com porta, esquema, caminho, credenciais ou `*` falha com `Configuração inválida: ALLOWED_HOSTS` (HOST-05, AC 5)
Proof: run integration | ✔ config: ALLOWED_HOSTS normaliza hostnames e rejeita porta, esquema, caminho, credenciais e curinga

**C6** - Sem `HOST`, o servidor escuta só em `127.0.0.1` (HOST-06, AC 6)
Proof: run integration | ✔ host: sem HOST o servidor escuta só em 127.0.0.1

**C7** - O container `mcp-tdd-erp4g` do SRV15VM tem `RestartPolicy` `always` (DEPLOY-01, AC 1)
Proof: walk - `docker inspect mcp-tdd-erp4g` no SRV15VM mostra RestartPolicy.Name=always

**C8** - O container publica `0.0.0.0:3100->3000/tcp` (DEPLOY-02, AC 2)
Proof: walk - `docker port mcp-tdd-erp4g` no SRV15VM mostra 3000/tcp -> 0.0.0.0:3100

**C9** - O container tem limite de memória de 256 MiB (DEPLOY-03, AC 3)
Proof: walk - `docker inspect mcp-tdd-erp4g` no SRV15VM mostra HostConfig.Memory=268435456

**C10** - O container grava logs json-file de 3 arquivos de 10 MB (DEPLOY-04, AC 4)
Proof: walk - `docker inspect mcp-tdd-erp4g` no SRV15VM mostra LogConfig json-file com max-size=10m e max-file=3

**C11** - O smoke `live` de outra máquina contra `http://192.168.254.230:3100/mcp` lista e chama as quatro tools e sai com 0 (DEPLOY-05, AC 5)
Proof: `npm run smoke -- http://192.168.254.230:3100/mcp live`

**C12** - Uma imagem candidata que não fica `healthy` em 60 s faz o script recriar o container com a imagem anterior e sair com código diferente de zero (DEPLOY-06, AC 6)
Proof: walk - `scripts/deploy-interno.sh` com uma candidata sem healthcheck sai com 1 e `docker inspect` mostra o container de volta na imagem anterior, healthy

**C13** - Um commit numa branch diferente de `master` roda só lint, formatação, typecheck e testes (DEPLOY-07, AC 1)
Proof: walk - o build da branch no job do Jenkins mostra o estágio Testes e os estágios Imagem, Deploy e Smoke pulados

**C14** - Um commit na `master` constrói a imagem desse commit e executa `scripts/deploy-interno.sh` (DEPLOY-08, AC 2)
Proof: walk - o build da `master` depois do merge mostra Imagem e Deploy, e `docker inspect` mostra o label org.opencontainers.image.revision igual ao commit

**C15** - Depois do deploy da `master`, o pipeline roda o smoke `live` contra `http://192.168.254.230:3100/mcp` (DEPLOY-09, AC 3)
Proof: walk - o build da `master` depois do merge mostra o estágio Smoke verde

**C16** - Seguindo o README, `claude mcp list` mostra `tdd-erp4g` conectado (DOC-01, AC 1)
Proof: walk - `claude mcp add --transport http tdd-erp4g http://192.168.254.230:3100/mcp` num diretório temporário, e `claude mcp list` mostra tdd-erp4g conectado

---

## Handoff

The feature's live state, written as it happens - a compaction gives no warning.

**Settled mid-build:** none
**Dispatched:** Verifier at HEAD `542023d`, 2026-11-26. Retornou com FAIL e 5 achados (verification.md).
**Walked:** 2026-11-26, commit `6a60dbe`, no SRV15VM (`ssh root@192.168.254.230`) e na máquina do dev (WSL na rede interna).

- **Build da imagem:** `git archive --format=tar HEAD | ssh <srv> docker build --label org.opencontainers.image.revision=<sha> -t mcp-tdd-erp4g:candidata -`. As 22 etapas passaram no builder clássico do Docker 19.03.13 e geraram a imagem `c91da3a5e0d5` (243 MB).
- **Servidor (C7 a C10):** `ssh <srv> sh -s mcp-tdd-erp4g:candidata < scripts/deploy-interno.sh` imprimiu `deploy ok` e saiu com 0 em 33 s. `docker inspect` mostrou:
  - `RestartPolicy.Name=always`;
  - `HostConfig.Memory=268435456`;
  - `LogConfig json-file {"max-file":"3","max-size":"10m"}`;
  - `Health=healthy`;
  - `ALLOWED_HOSTS=192.168.254.230`;
  - o label `revision` igual ao commit.

  `docker port` mostrou `3000/tcp -> 0.0.0.0:3100`. O aviso "kernel does not support swap limit" é do kernel Debian 10 e não impede o limite de memória.
- **Smoke pela rede (C11):** `curl http://192.168.254.230:3100/health` respondeu `{"status":"ok","version":"0.1.0"}` com 200. `npm run smoke -- http://192.168.254.230:3100/mcp live` saiu com 0 e com `"ok":true`, listando as quatro tools, com a skill `consultar-docs-tdd`.
- **Rollback (C12):**
  - A imagem `mcp-tdd-erp4g:quebrada` foi criada com `FROM mcp-tdd-erp4g:atual` e `HEALTHCHECK --interval=5s --retries=1 CMD exit 1`.
  - `sh -s mcp-tdd-erp4g:quebrada < scripts/deploy-interno.sh` imprimiu `deploy falhou: ... não ficou healthy em 60s` e o fim do log. Depois imprimiu `rollback: mcp-tdd-erp4g healthy de novo com a imagem anterior (sha256:c91da3a5...)` e saiu com 1, em 100 s.
  - `docker inspect` mostrou `imagem=sha256:c91da3a5...`, `Health=healthy` e `Restart=always`.
  - A imagem `quebrada` foi removida em seguida.
- **Claude Code (C16):** num diretório temporário, `claude mcp add --transport http tdd-erp4g http://192.168.254.230:3100/mcp` e depois `claude mcp list` mostrou `tdd-erp4g: http://192.168.254.230:3100/mcp (HTTP) - ✔ Connected`. O registro foi removido com `claude mcp remove tdd-erp4g -s local`.
- **Branch no Jenkins (C13)**, 2026-11-26 10:28:
  - Com OK do usuário: push da branch (`7a6daa0`), job "MCP TDD ERP4g" criado a partir de "Painel de Controle AWS" e webhook id 79 no GitLab, só push.
  - O build #1 de `feat/deploy-servidor-interno` terminou em SUCCESS em 1m25s. O estágio Testes rodou `npm run lint`, `npm run format:check` ("All matched files use Prettier code style!"), `npm run typecheck` e `npm test` (4 unitários e 17 de integração, todos passando).
  - O console mostra `Stage "Imagem" skipped due to when conditional`, e o mesmo para "Deploy" e "Smoke".
  - A `master` não aparece no job, porque ainda não tem Jenkinsfile.
- **Pendentes:** C14 e C15 dependem do merge na `master`.

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3

Phase 1:  T1 ------→ T2 ------→ T3
Phase 2:  T4 ------→ T5
Phase 3:  T6 ------→ T7 ------→ T8
```

Execution is strictly sequential - there is no intra-phase parallelism. Oito tarefas cabem num lote só: execução inline, sem sub-agentes de implementação.

**Fora do código, com OK explícito do usuário a cada ação (Blast radius):**
- subir a versão da branch no SRV15VM para os walks C7 a C12 e C16;
- `git push` da branch;
- criar o job e o webhook (C13);
- C14 e C15 dependem do merge do Gerson.
