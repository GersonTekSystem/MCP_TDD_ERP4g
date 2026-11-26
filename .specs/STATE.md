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
- **Phase / Task**: Execute concluído; T1 a T12 implementadas. Verificação independente de T12 pendente.
- **Completed**: Core do catálogo, quatro Tools, Streamable HTTP, imagem Docker, smoke live, documentação operacional e atalhos `docker:rebuild` e `docker:start`.
- **In-progress**: Verificação independente de MCP-37 e MCP-38.
- **Next step**: Validar os atalhos Docker de T12 e atualizar validation.md.
- **Blockers**: Nenhum.
- **Uncommitted files**: alterações de T12 antes do commit atômico.
- **Branch**: main.
