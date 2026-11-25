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
- **Phase / Task**: Verify concluído; T1 a T11 implementadas e verificadas.
- **Completed**: Core do catálogo, quatro Tools, Streamable HTTP, imagem Docker, smoke live, documentação operacional e validação independente PASS.
- **In-progress**: Nenhum.
- **Next step**: Conectar um cliente MCP local a `http://127.0.0.1:3000/mcp` para a avaliação inicial de uso.
- **Blockers**: Nenhum.
- **Uncommitted files**: validation.md e atualizações finais de rastreabilidade.
- **Branch**: main.
