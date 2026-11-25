# STATE

## Decisions

### AD-001
- **Decision**: Manter autoria das skills no portal e consumir seu manifesto HTTP neste serviço independente.
- **Reason**: A documentação já publica arquivos, pacotes e hashes; o MCP deve acompanhar conteúdo sem reconstrução da imagem.
- **Trade-off**: Leituras e renovações dependem da origem; disponibilidade offline e histórico ficam fora do MVP.
- **Scope**: Todas as integrações de catálogo deste repositório.
- **Date**: 2026-11-25
- **Status**: active

## Handoff

- **Feature**: .specs/features/skills-mcp-mvp
- **Phase / Task**: Execute; T1 a T11 implementadas, aguardando verificação independente.
- **Completed**: Core do catálogo, quatro Tools, Streamable HTTP, imagem Docker, smoke live e documentação operacional.
- **In-progress**: Validação TLC independente e sensor de discriminação.
- **Next step**: Reexecutar gates, confrontar os 36 requisitos e gerar validation.md.
- **Blockers**: Nenhum.
- **Uncommitted files**: README.md, CONSTITUTION.md, STATE.md e tasks.md da conclusão de T11.
- **Branch**: main.
