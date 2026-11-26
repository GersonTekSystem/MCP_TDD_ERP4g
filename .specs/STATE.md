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

- **Feature**: .specs/features/knowledge-tools
- **Phase / Task**: Planejamento SDD concluído; Execute não iniciado por instrução explícita do usuário.
- **Completed**: Spec com 38 requisitos, contexto, pesquisa, design, comandos portáveis, 12 tarefas, plano de testes e prompt autossuficiente. MVP skills-mcp-mvp permanece entregue/verificado no commit 2a56a65, publicado em origin/master.
- **In-progress**: Nenhuma implementação. T1 a T12 da nova feature estão pendentes.
- **Next step**: Quando o usuário solicitar implementação, seguir implementation-prompt.md; reconciliar origin/master (9614c34, 19 commits adiante no fechamento) preservando AD-002/deploy/ALLOWED_HOSTS, depois iniciar a emenda de T1 com próximo ID/versão livre.
- **Blockers**: Nenhum para planejamento. Runtime/compatibilidade dos quatro harnesses serão verificados na execução futura.
- **Uncommitted files**: .specs/features/knowledge-tools/ e atualização deste Handoff. Sem alteração de fontes, configuração de cliente ou Docker nesta rodada.
- **Branch**: main, acompanhando origin/master; permanecer no checkout atual.
