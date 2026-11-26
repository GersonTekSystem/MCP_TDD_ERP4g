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

## Handoff

- **Feature**: .specs/features/deploy-servidor-interno
- **Phase / Task**: Execute concluído (T1 a T8). O Verificador deu FAIL com 5 achados. Quatro foram fechados (`1af1e74`, `fd92e10` e `91459f2`, o C13). Continua aberto C14/C15 (build da `master` depois do merge).
- **Completed**:
  - spec e tasks aprovadas em 2026-11-26;
  - versão da branch publicada no SRV15VM (`6a60dbe`), com walks C7 a C12 e C16;
  - `check_proofs` com 20 pass na rodada 2.
- **In-progress**: Nenhum.
- **Next step**:
  1. MR de `feat/deploy-servidor-interno` para `master` e merge pelo Gerson.
  2. Acompanhar o build da `master` (Testes → Imagem → Deploy → Smoke) e fazer o walk de C14 e C15 (label `org.opencontainers.image.revision` igual ao commit do merge).
  3. Fechar o achado, rodar `check_proofs` e `validate_verification` e destilar as lições.
- **Blockers**: merge do Gerson.
- **Uncommitted files**: `.specs/features/deploy-servidor-interno/proofs.md`, que o `check_proofs` regenera a cada HEAD e fica fora do commit.
- **Branch**: feat/deploy-servidor-interno, enviada ao GitLab. Job Jenkins "MCP TDD ERP4g" e webhook id 79 criados em 2026-11-26.
