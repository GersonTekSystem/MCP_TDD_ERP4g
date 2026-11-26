# Knowledge tools e atalhos: contexto

Data: 2026-11-26. Status: planejamento concluído, implementação não iniciada.

## Feature Boundary

Adicionar `search_knowledge`, `get_knowledge_document` e `get_knowledge_context` ao MCP existente, mantendo as quatro tools de skills. Publicar sete MCP Prompts e gerar adaptadores equivalentes para OpenCode, Codex, Claude Code e Antigravity a partir de um catálogo canônico.

## Decisões do usuário

- Produzir APENAS SDD nesta entrega. Não implementar, trocar branch ou criar worktree.
- Trabalhar no repositório `MCP_TDD_ERP4g`, atualmente na branch local `main`, que acompanha `origin/master`.
- A base é a documentação publicada do TDD ERP, incluindo arquitetura, units, guias e casos.
- Incluir atalhos de chat, como `/tdd-erp:list_skills`.
- Tornar o contrato de comandos agnóstico de harness, com declarações redundantes onde o cliente exigir formato próprio; cobrir também Claude Code e Antigravity.
- Entregar recomendação de capacidade do modelo, precisão dos pesos (FP4, FP8, INT4, FP16), effort e prompt autossuficiente.
- Preservar a convenção já solicitada: somente dois arquivos de testes automatizados, unitário e integração, com agregações de comportamento relevantes.

## Premissas propostas pelo planejamento

Estas decisões técnicas não foram confirmadas individualmente pelo usuário. A aprovação futura da implementação adota os defaults explicitados em spec.md.

- Busca textual em metadados e corpo, sem embeddings. Corpus limitado em memória, carregado na primeira consulta e renovado por TTL.
- Consumir índice e Markdown individuais. `llms.txt` continua documentado como exportação agregada, sem dependência de parsing em runtime.
- Recalcular o hash agregado conforme o gerador atual do portal para vincular o corpus a `contentVersion`.
- Usar a origem, TTL e timeout já configurados. O domínio do servidor MCP pode ser diferente do domínio da documentação.
- Não ocultar falha parcial: snapshot novo só fica disponível após todas as leituras e a verificação do hash.
- Documentos `hidden` ficam fora das respostas. São baixados para validar o hash agregado, pois o gerador inclui esses documentos no corpus. Isso é filtro de descoberta, não controle de acesso.
- MCP Prompts preparam instruções para chamar tools. Não executam consultas por conta própria nem garantem que todo harness ofereça a mesma sintaxe de slash command.
- O namespace OpenCode vem da chave do servidor no cliente: `tdd-erp4g` atualmente; `tdd-erp` se assim configurado. Não renomear configurações pessoais automaticamente.
- Codex: fornecer sete wrappers de skill e templates de custom prompts como compatibilidade explícita com o mecanismo depreciado; não prometer o namespace OpenCode no Codex.
- Gerar todas as declarações a partir do catálogo compartilhado e testar sua equivalência; nenhum adaptador mantém lógica de negócio independente.

## Ideias adiadas

Busca semântica/BM25, LangChain, banco vetorial, LLM dentro do serviço, vários catálogos, atualização do portal, download/install de skills no host, distribuição por plugin, CI/CD e deploy.

## Limite desta entrega

Os artefatos descrevem trabalho futuro. Não criar `validation.md`, declarar runtime PASS ou repetir os testes do MVP como prova desta feature. O histórico do MVP permanece válido para a versão anterior.
