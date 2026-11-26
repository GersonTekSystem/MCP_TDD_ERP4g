# Revisão do planejamento

Resultado: SDD estruturalmente consistente e pronta para uma futura execução. Implementação não iniciada. Esta revisão documental do autor não substitui o verificador independente de runtime.

Data: 2026-11-26. Base: `2a56a654b83f448375421e990a65a0aadfe672fb`. Branch mantida: `main`, upstream `origin/master`. No fechamento, remoto em `9614c34`, 19 commits adiante; diferença registrada e reconciliação prevista antes da implementação. Nenhum pull/merge realizado.

## Escopo final

- Três tools novas de conhecimento; quatro tools de skills preservadas.
- Busca textual no corpo/metadados, leitura paginada e contexto limitado por bytes UTF-8.
- Corpus normalizado com SHA agregado, cache independente e limites explícitos.
- Sete comandos canônicos, sete MCP Prompts e exportações para OpenCode, Codex, Claude Code, Antigravity e uso portátil.
- Matriz de sintaxe real por harness, sem prometer slash universal.
- 38 requisitos EARS e 12 tarefas com testes na própria tarefa e commits propostos.
- Dois arquivos de testes automatizados, preservando a convenção do usuário.
- Modelo, effort, precisão e prompt autossuficiente em implementation-prompt.md.

## Checagens executadas nesta rodada

| Checagem | Resultado |
| --- | --- |
| validate_spec.py knowledge-tools --strict | 0 erros, 0 avisos |
| validate_tasks.py knowledge-tools | 0 erros, 1 aviso: T1 é documentação, Tests:none confirmado pela matriz |
| IDs de critérios versus rastreabilidade | 38 únicos, correspondência integral |
| Requisitos mapeados nas tarefas | 38/38 |
| Tarefas identificadas | 12, com dependências e diagrama consistentes |
| Links locais dos artefatos | Sem alvo ausente |
| git diff --check | Sem erros de whitespace; aviso Git de conversão LF/CRLF não é erro |

A configuração .prettierignore exclui .specs e Markdown; não apresentar a execução do formatador como validação desses documentos. Não rodar testes/build/Docker para alegar validação da feature ainda inexistente. validate_state.py e validation.md pertencem ao fechamento da implementação futura, não a este planejamento.

## Consistência revisada

Constituição vigente ainda descreve quatro tools; a emenda é a primeira tarefa futura, sem alteração do root nesta rodada. O MVP permanece histórico. O hash knowledge é do corpus normalizado, enquanto catalogVersion é do catálogo de skills; nenhum requisito exige que coincidam. O papel do llms.txt é explícito. O corpus inclui hidden no hash, mas não nas respostas. Orçamento usa bytes do conteúdo e offset usa pontos de código; nenhuma promessa de contagem de tokens foi feita.

Os comandos são declarações geradas a partir de fonte única. A sintaxe é adaptada: OpenCode pode usar o alias literal solicitado; Claude Code possui namespace MCP próprio; Codex usa skills ou custom prompts depreciados; Antigravity atual usa skills. Testes estruturais de exportação e execução real no harness têm estados distintos. Clientes indisponíveis ficam identificados, sem compatibilidade runtime fictícia.

## Entrega documental

Criados somente arquivos sob .specs/features/knowledge-tools e atualizado o Handoff de .specs/STATE.md. Nenhum fonte, script operacional, Dockerfile, pacote, configuração pessoal, portal ou adaptador executável foi alterado. Não houve commit ou push desta rodada. As tarefas continuam pendentes e o prompt está pronto para ser acionado em um pedido futuro.
