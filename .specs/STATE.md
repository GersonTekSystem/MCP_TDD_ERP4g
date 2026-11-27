# STATE

## Decisions

### AD-001
- **Decision**: Manter autoria das skills no portal e consumir seu manifesto HTTP neste serviço independente.
- **Reason**: A documentação já publica arquivos, pacotes e hashes; o MCP deve acompanhar conteúdo sem reconstrução da imagem.
- **Trade-off**: Leituras e renovações dependem da origem; disponibilidade offline e histórico ficam fora do MVP.
- **Scope**: Todas as integrações de catálogo deste repositório.
- **Date**: 2026-11-25
- **Status**: active

### AD-002
- **Decision**: Publicar o MCP no servidor interno do Jenkins (SRV15VM, `http://192.168.254.230:3100/mcp`), atualizado por pipeline Jenkins a cada commit na `master`. Os hosts aceitos passam a ser configuráveis por `ALLOWED_HOSTS`. A execução local continua só em loopback. O princípio 7 da constituição e o AGENTS.md são emendados para refletir isso (constituição 1.1.0).
- **Reason**: GitLab e Jenkins são internos; hospedar o MCP na AWS não compensa. Perguntas ao usuário em 2026-11-26:
  - "Quando o Gerson atualizar o código, como o container deve ser atualizado?" → "Pipeline no Jenkins".
  - "Emendo o princípio 7 e o AGENTS.md para permitir o deploy no servidor interno via Jenkins (local continua só loopback), com versão 1.1.0 e decisão AD-002 no STATE.md?" → "Sim, emendar".
  - "Posso subir no servidor (192.168.254.230:3100) a versão da branch, antes do Gerson revisar o MR, para validar que funciona de verdade pela rede?" → "Sim, validar antes".
  - Restrição do usuário: "O host tem que permanecer local quando o servidor estiver rodando localmente para debug".
- **Trade-off**: O serviço fica aberto à rede interna sem autenticação, o que é aceitável porque ele só lê conteúdo já público no portal. O deploy depende do Docker 19.03.13 do SRV15VM e convive com o reboot diário das 07:00.
- **Scope**: CONSTITUTION.md (princípio 7), AGENTS.md, `src/config.ts`, `src/http/app.ts`, Jenkinsfile e feature `.specs/features/deploy-servidor-interno`.
- **Date**: 2026-11-26
- **Status**: active

### AD-003
- **Decision**: Consumir knowledge publicado no portal em repositório independente de skills, verificando o corpus normalizado contra contentVersion; expor sete tools, sete prompts e adaptadores de comandos gerados. Constituição 1.2.0.
- **Reason**: Consultar arquitetura e contratos pelo MCP com versão coerente, sem transferir autoria do portal nem depender de HTTP externo no harness.
- **Trade-off**: A primeira consulta carrega o corpus limitado; renovação depende da origem e não usa stale fallback. catalogVersion e contentVersion não se comparam.
- **Scope**: Feature knowledge-tools e wrappers próprios deste MCP, sem instalação automática, alteração do portal, pipeline ou deploy. AD-002 permanece ativa.
- **Date**: 2026-11-26
- **Status**: active

## Handoff

- **Feature**: .specs/features/knowledge-tools
- **Phase / Task**: T1..T12 implemented locally. Independent verifier pending.
- **Completed**: Seven tools, seven pure prompts, canonical catalog, deterministic 44-file adapters, read-only drift check, README. Build gate: 14 unit + 25 integration = 39 pass. Docker rebuild/live smoke passed; container healthy/node/loopback3100. OpenCode2.3.0 command engine and Codex0.172.0 explicit skills performed all four required calls. Sanitized receipts in feature/uat-receipts.json.
- **In-progress**: No implementation task. No validation.md created by author.
- **Next step**: Independent verifier performs spec-anchored review and sensor on temporary copies, writes validation.md; then validate_state.py.
- **Blockers**: None for mandatory core. Claude absent; Antigravity UI optional capture stalled, no isolated runtime proof. Visual slash/IDE menus not observed; actual OpenCode command engine and Codex CLI invocations proved.
- **Uncommitted files**: T12 documentation/status/receipts being committed atomically; expect clean after commit.
- **Branch**: main, same checkout. No push/deploy/worktree. AD-002/Jenkins/ALLOWED_HOSTS preserved.

## Histórico de handoff de deploy

O handoff integrado de origin/master registrava Execute T1..T8 do deploy concluído e verificador FAIL com cinco achados, quatro fechados (1af1e74, fd92e10 e 91459f2/C13). C14/C15 dependiam do build da master após merge. A branch fora publicada no SRV15VM (6a60dbe), walks C7..C12/C16 e check_proofs com 20 pass na rodada 2. Próximos passos históricos: merge pelo Gerson, acompanhar build Testes/Imagem/Deploy/Smoke, conferir label org.opencontainers.image.revision, fechar achado e validar provas. Job Jenkins MCP TDD ERP4g e webhook 79 criados em 2026-11-26. Não há ação de deploy nesta feature; os artefatos originais foram preservados.
