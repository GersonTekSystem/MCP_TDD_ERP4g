# Contexto do MVP

**Gathered:** 2026-11-25
**Spec:** .specs/features/skills-mcp-mvp/spec.md
**Status:** contexto registrado para a especificação completa solicitada.

## Feature Boundary

MCP TypeScript independente do portal, capaz de consultar suas skills e executar em uma imagem Docker. A entrega desta etapa é a constituição e os artefatos SDD completos. Código, Dockerfile executável e testes de conexão fazem parte da execução das tarefas especificadas.

## Implementation Decisions

Decisões explícitas do usuário: usar este repositório vazio; TypeScript; Dockerfile; evitar .gitlab-ci.yml e dependência de Runner; não realizar deploy; prever testes de conexão. A proposta anterior de quatro ferramentas de consulta fornece a base do MVP.

Testes unitários, integração HTTP e smoke ao container com cliente MCP oficial: base confirmada pelo usuário em resposta assíncrona em 2026-11-25.

### Agent's Discretion

O usuário concedeu liberdade criativa para estruturar o repositório. Foi adotada a arquitetura de adaptador HTTP do catálogo, já recomendada na conversa. A criação completa dos artefatos foi solicitada de uma vez; não há necessidade de interromper a escrita entre spec, contexto, desenho e tarefas.

### Declined / Undiscussed Gray Areas → Assumptions

Premissas propostas, sem atribuir aprovação individual ao usuário:
- Execução inicial local sem autenticação, com publicação Docker em loopback.
- Cache do índice por 300 segundos; sem servir snapshot expirado quando a origem falhar.
- Arquivos baixados sob demanda; sem cache persistente e sem instalação local.
- Ferramentas MCP como interface inicial; resources/prompts e stdio poderão ser avaliados depois.

Essas premissas estão fechadas com default e motivo em spec.md. Não existem decisões de produto bloqueantes para redigir os documentos.

## Specific References

Catálogo: https://tdd-erp.teksystem.com.br/skills/index.json.
Contexto: caminho agents.markdown do mesmo índice.
O portal entrega arquivos de apoio e ZIPs com hashes. A consulta real de 2026-11-25 encontrou seis skills; esse número é observação, não limite fixo do produto.

## Deferred Ideas

Instalador local, atualização nativa de skills, múltiplos catálogos, autenticação para publicação remota, resources/prompts, pesquisa documental e versionamento imutável no portal são evoluções separadas. O consumidor não modifica o catálogo de origem para viabilizar o MVP.
