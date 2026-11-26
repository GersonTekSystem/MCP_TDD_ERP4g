# Deploy Servidor Interno Specification

**Approved**: 2026-11-26 - user: "Aprovo a spec"

Data: 2026-11-26. Escopo: Medium. O desenho fica inline nesta spec; as tarefas vão em tasks.md.
Status: spec aprovada; tarefas em preparação.
Documento normativo junto de CONSTITUTION.md e da decisão AD-002 em .specs/STATE.md.

## Problem Statement

O MCP só atende requisições endereçadas a `localhost`, porque `src/http/app.ts` fixa `allowedHosts: ['127.0.0.1', 'localhost', '[::1]']`, e só roda na máquina de quem o builda. Por isso os devs da Tek-System não conseguem usá-lo pela rede. GitLab e Jenkins são internos, então o MCP passa a rodar no servidor do Jenkins (SRV15VM, 192.168.254.230). Lá ele precisa voltar sozinho depois do reboot diário das 07:00 e ser atualizado pelo Jenkins a cada commit na `master`, sem deixar de rodar só em loopback quando alguém o executa localmente para debug.

## Goals

- [ ] Um dev da rede interna usa o MCP em `http://192.168.254.230:3100/mcp` com o cliente MCP oficial.
- [ ] A execução local continua aceitando só loopback quando `ALLOWED_HOSTS` não está definida.
- [ ] O container do servidor volta sozinho depois do reboot e fica limitado em memória e em logs.
- [ ] Um commit na `master` publica a nova versão sem passo manual, e uma versão que não fica saudável é trocada de volta pela anterior.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Autenticação, quotas e TLS | Rede interna e conteúdo já público no portal; decisão registrada em AD-002 |
| Nome DNS interno | O usuário escolheu acesso por IP e porta em 2026-11-26 |
| Aviso de falha no Teams | Não é verificável antes do merge sem provocar uma falha; pode entrar depois |
| Registry de imagens (ECR) ou .gitlab-ci.yml | A imagem é construída e usada no mesmo host; a empresa usa Jenkins |
| Alterar `docker:rebuild`, `docker:start` ou o roteiro local do README | Continuam publicando em `127.0.0.1:3100` para debug local |
| Rollback quando só o smoke falha | A falha pode estar no catálogo de origem, e não na versão nova |
| Proteger a API Docker exposta em `tcp://0.0.0.0:2376` no SRV15VM | Risco do servidor, fora deste repositório |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Formato de `ALLOWED_HOSTS` | Hostnames separados por vírgula, normalizados por `new URL('http://' + item).hostname`. Itens vazios são ignorados. | O SDK compara só o hostname (`validateHostHeader` em `@modelcontextprotocol/server` 2.4.0, lido no `node_modules` instalado). Context7 não está disponível neste ambiente. | y - fato do código |
| Loopback com `ALLOWED_HOSTS` definida | `127.0.0.1`, `localhost` e `[::1]` continuam sempre aceitos | O `HEALTHCHECK` do Dockerfile chama `http://127.0.0.1:3000/health` | y - fato do código |
| Porta no servidor | `3100` publicada em `0.0.0.0` | É a mesma porta do roteiro local e está livre no SRV15VM | y - plano aprovado em 2026-11-26 |
| Limite de memória | 256 MiB | O servidor tem 6,8 GB de RAM, sem swap, e picos de build às 12h e às 18h | y - plano aprovado em 2026-11-26 |
| Logs do container | json-file, 3 arquivos de 10 MB | Sem limite, logs de containers antigos chegaram a 49 MB neste servidor | y - plano aprovado em 2026-11-26 |
| Prazo de saúde no deploy | 60 s | O `HEALTHCHECK` roda a cada 30 s, então o prazo cobre duas verificações | y - plano aprovado em 2026-11-26 |
| Imagem de teste do pipeline | `node:24.11.1-bookworm-slim`, a mesma base do Dockerfile | O job "Docs TDD ERP" já roda `node:24-bookworm` no Docker 19.03 desse servidor | y - fato do ambiente |
| Builds simultâneos | `disableConcurrentBuilds()` no Jenkinsfile | Dois deploys simultâneos disputariam o mesmo container | y - padrão do agente; o código decide |
| Imagens antigas | Perdem a tag e são removidas pelo `docker image prune -f` do cron das 06:50 | A limpeza diária já existe no SRV15VM | y - fato do ambiente |
| Validação antes do merge | Subir a versão da branch no servidor com o mesmo script do pipeline | "Sim, validar antes" (AD-002) | y - AD-002 |

**Open questions:** none - todas foram resolvidas ou registradas acima.

---

## User Stories

### P1: Acessar o MCP pela rede interna ⭐ MVP

**User Story**: Como dev da Tek-System, quero chamar o MCP pelo IP do servidor, para que meu agente use as skills sem que eu precise subir o MCP na minha máquina.

**Why P1**: Sem isso o MCP não sai da máquina de quem o builda.

**Acceptance Criteria**:

1. WHILE `ALLOWED_HOSTS` não estiver definida o servidor SHALL responder 403 com o erro JSON-RPC `-32000` e a mensagem `Invalid Host: <hostname>` a toda requisição cujo hostname do cabeçalho `Host` não seja `127.0.0.1`, `localhost` ou `[::1]`. (HOST-01)
2. WHEN `ALLOWED_HOSTS` contiver `192.168.254.230` e `GET /health` chegar com `Host: 192.168.254.230:3100` THEN o servidor SHALL responder 200 com `{"status":"ok"}`. (HOST-02)
3. WHILE `ALLOWED_HOSTS` estiver definida o servidor SHALL continuar respondendo 200 a `GET /health` com `Host` igual a `127.0.0.1`, `localhost` ou `[::1]`. (HOST-03)
4. WHILE `ALLOWED_HOSTS` estiver definida o servidor SHALL responder 403 com `Invalid Host: <hostname>` a um hostname que não esteja na lista nem no loopback. (HOST-04)
5. IF um item de `ALLOWED_HOSTS` tiver porta, esquema, caminho, credenciais ou o curinga `*` THEN a configuração SHALL falhar com `Configuração inválida: ALLOWED_HOSTS` antes de o processo abrir a porta. (HOST-05)
6. WHILE `HOST` não estiver definida o servidor SHALL escutar somente em `127.0.0.1`. (HOST-06)

**Independent Test**: Subir o processo com `ALLOWED_HOSTS=192.168.254.230` e chamar `/health` com cada `Host`; subir sem a variável e ver o 403.

---

### P1: Manter o MCP ligado no servidor ⭐ MVP

**User Story**: Como dev, quero que o MCP do servidor esteja sempre disponível, para que eu não dependa de ninguém religá-lo depois do reboot diário.

**Why P1**: O SRV15VM reinicia todo dia às 07:00.

**Acceptance Criteria**:

1. The container `mcp-tdd-erp4g` do SRV15VM SHALL ter política de reinício `always`. (DEPLOY-01)
2. The container `mcp-tdd-erp4g` SHALL publicar a porta 3000 do processo em `0.0.0.0:3100` do servidor. (DEPLOY-02)
3. The container `mcp-tdd-erp4g` SHALL rodar com limite de memória de 256 MiB. (DEPLOY-03)
4. The container `mcp-tdd-erp4g` SHALL gravar logs json-file limitados a 3 arquivos de 10 MB. (DEPLOY-04)
5. WHEN o smoke `live` rodar de outra máquina da rede contra `http://192.168.254.230:3100/mcp` THEN ele SHALL listar e chamar as quatro tools e terminar com código 0. (DEPLOY-05)
6. IF o container novo não ficar `healthy` em 60 s THEN `scripts/deploy-interno.sh` SHALL recriar o container com a imagem que rodava antes e terminar com código diferente de zero. (DEPLOY-06)

**Independent Test**: Rodar `scripts/deploy-interno.sh` no SRV15VM, inspecionar o container e rodar o smoke da máquina do dev. Repetir com uma imagem que não fica saudável e ver o container anterior de volta.

---

### P1: Atualizar pelo Jenkins ⭐ MVP

**User Story**: Como mantenedor do MCP, quero que um commit na `master` publique a nova versão, para que ninguém precise acessar o servidor para atualizar.

**Why P1**: É o motivo de hospedar o MCP junto do GitLab e do Jenkins internos.

**Acceptance Criteria**:

1. WHEN um commit chegar a uma branch diferente de `master` THEN o pipeline SHALL rodar somente lint, formatação, typecheck e testes, sem construir imagem nem alterar o container. (DEPLOY-07)
2. WHEN um commit chegar à `master` THEN o pipeline SHALL construir a imagem desse commit e executar `scripts/deploy-interno.sh` com ela. (DEPLOY-08)
3. WHEN o deploy da `master` terminar com sucesso THEN o pipeline SHALL rodar o smoke `live` contra `http://192.168.254.230:3100/mcp`. (DEPLOY-09)

**Independent Test**: Um push numa branch mostra no Jenkins só o estágio de testes; o merge na `master` mostra Testes → Imagem → Deploy → Smoke.

---

### P2: Conectar um cliente ao servidor interno

**User Story**: Como dev, quero um roteiro curto no README, para conectar meu cliente MCP ao servidor interno.

**Why P2**: O MCP já funciona sem o roteiro, mas cada dev precisaria descobrir o endereço.

**Acceptance Criteria**:

1. WHEN um dev seguir a seção "Servidor interno" do README no Claude Code THEN `claude mcp list` SHALL mostrar `tdd-erp4g` como conectado. (DOC-01)

**Independent Test**: Executar o roteiro em um diretório temporário com escopo de projeto.

---

## Edge Cases

- WHEN o cabeçalho `Host` trouxer outra porta com um hostname permitido (`192.168.254.230:9999`) THEN o servidor SHALL aceitá-lo, porque o SDK compara só o hostname (coberto por HOST-02).
- WHEN `ALLOWED_HOSTS` trouxer um hostname em maiúsculas THEN a configuração SHALL normalizá-lo para minúsculas, como o `URL` faz com o cabeçalho (coberto por HOST-05).
- IF não houver container anterior no primeiro deploy e o novo não ficar saudável THEN `scripts/deploy-interno.sh` SHALL terminar com código diferente de zero sem container no ar (coberto por DEPLOY-06).

## Implicit Requirements Sweep

| Dimension | Decision |
| --- | --- |
| Input validation & bounds | HOST-05 |
| Failure / partial-failure states | DEPLOY-06; a falha só do smoke fica fora (Out of Scope) |
| Auth boundaries & rate limits | N/A porque a rede é interna e o conteúdo é público (AD-002) |
| Concurrency / ordering | `disableConcurrentBuilds()` (Assumptions) |
| Observability | DEPLOY-04; aviso no Teams fora (Out of Scope) |
| Remaining dimensions | N/A para este escopo; a falha do catálogo de origem já é tratada pelo MVP (MCP-20 e seguintes) |

## Requirement Traceability

| Requirement ID | Story | Tasks | Phase | Status |
| --- | --- | --- | --- | --- |
| HOST-01 | Rede interna | T2 | Execute | Implementing |
| HOST-02 | Rede interna | T2 | Execute | Implementing |
| HOST-03 | Rede interna | T2 | Execute | Implementing |
| HOST-04 | Rede interna | T2 | Execute | Implementing |
| HOST-05 | Rede interna | T1, T3 | Execute | Implementing |
| HOST-06 | Rede interna | T2 | Execute | Implementing |
| DEPLOY-01 | Servidor | T4 | Execute | Implementing |
| DEPLOY-02 | Servidor | T4 | Execute | Implementing |
| DEPLOY-03 | Servidor | T4 | Execute | Implementing |
| DEPLOY-04 | Servidor | T4 | Execute | Implementing |
| DEPLOY-05 | Servidor | T4 | Execute | Implementing |
| DEPLOY-06 | Servidor | T4 | Execute | Implementing |
| DEPLOY-07 | Jenkins | T5 | Execute | Implementing |
| DEPLOY-08 | Jenkins | T5 | Execute | Implementing |
| DEPLOY-09 | Jenkins | T5 | Execute | Implementing |
| DOC-01 | Cliente | T6 | Execute | Implementing |

**Coverage:** 16 total, 16 mapped to tasks, 0 unmapped

## Sources

- **Pedido do usuário, 2026-11-26:** hospedar o MCP do Gerson no servidor interno do Jenkins, ligando automaticamente como os outros containers.
- **Restrição do usuário, 2026-11-26:** "O host tem que permanecer local quando o servidor estiver rodando localmente para debug". Coberta por HOST-01 e HOST-06.
- **Plano aprovado pelo usuário em 2026-11-26** (fora do repositório): decide a variável `ALLOWED_HOSTS`, o acesso por IP e porta e o pipeline no Jenkins.
- **CONSTITUTION.md, princípio 7, e AD-002:** autorizam a emenda que permite o deploy no servidor interno.
- **`node_modules/@modelcontextprotocol/server/dist/index.mjs` (`validateHostHeader`) e `node_modules/@modelcontextprotocol/express/dist/index.mjs` (`createMcpExpressApp`), versões 2.4.0 e 2.0.2:** definem a validação de host e o 403 `-32000`.
- **Levantamento do SRV15VM, 2026-11-26:**
  - Debian 10, Docker 19.03.13, porta 3100 livre e entrada `ACCEPT`;
  - o container `jenkins` tem `/var/run/docker.sock` e `/usr/bin/docker` montados;
  - reboot diário às 07:00 (`0 7 * * * /sbin/reboot`).

## Success Criteria

- [ ] Um dev conecta o Claude Code ao MCP do servidor seguindo o README, sem ajuda.
- [ ] Depois do reboot das 07:00 de 2026-11-27, `docker ps` mostra `mcp-tdd-erp4g` `Up` e `healthy`.
- [ ] O primeiro build da `master` depois do merge passa por Testes, Imagem, Deploy e Smoke.
