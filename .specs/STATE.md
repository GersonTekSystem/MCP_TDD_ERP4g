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
- **Phase / Task**: Verify concluído; T1 a T12 implementadas e 38/38 requisitos verificados independentemente.
- **Completed**: Core do catálogo, quatro Tools, Streamable HTTP, imagem Docker, smoke live, documentação operacional, atalhos `docker:rebuild` e `docker:start`, integração com OpenCode e Codex, Gate Operations e sensor de discriminação.
- **In-progress**: Nenhum.
- **Next step**: MVP pronto para uso local e evoluções posteriores.
- **Blockers**: Nenhum.
- **Uncommitted files**: Nenhum.
- **Branch**: main.
