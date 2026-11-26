# Evidências para o planejamento

Consulta em 2026-11-26; base do MCP: commit `2a56a654b83f448375421e990a65a0aadfe672fb`. Este arquivo registra pesquisa, não validação da implementação futura.

Na checagem final, origin/master passou a apontar para `9614c34` (merge de deploy-servidor-interno), 19 commits além do checkout. A leitura do diff remoto mostrou ALLOWED_HOSTS em config/app, testes de hosts e governança de Jenkins; não introduziu as tools knowledge. Constituição remota 1.1.0 e AD-002 já estão ocupadas. Planejamento prevê reconciliação antes de T1, próxima emenda 1.2.0/AD-003 e preservação dessas mudanças. Não foi feito pull/merge nesta rodada.

## Código e contratos existentes

| Fonte | Evidência | Consequência |
| --- | --- | --- |
| `src/mcp/server.ts:169` | Quatro tools registradas; envelopes JSON em texto e structuredContent | Acrescentar três tools preservando contratos antigos |
| `src/mcp/server.ts:127` | Wrapper de erro e logging centralizados | Reutilizar sem registrar corpos ou consultas |
| `src/catalog/fetch.ts:8` | Timeout e limites por requisição, redirects recusados | Adicionar cancelamento externo opcional para interromper uma carga agregada |
| `src/catalog/repository.ts` | Snapshot, TTL e single-flight para skills | Reutilizar o padrão em repositório separado, sem compartilhar versões |
| `src/http/app.ts:44` | McpServer por request HTTP | KnowledgeRepository precisa viver no processo, fora da factory por request |
| `scripts/smoke.mjs:8` | Lista exata de quatro tools | Atualizar expectativa para sete de forma rastreada, mantendo rejeição de faltas/extras |
| `tests/mcp-tools.test.ts`; `tests/core.integration.test.ts` | Dois arquivos; SDK real em memória e HTTP com fixtures | Ampliar os mesmos arquivos |
| `CONSTITUTION.md` | Missão de skills, quatro ferramentas, hash antes da entrega | T1 propõe emenda explícita; não ignorar o conflito |
| `package.json` | Node 24, TypeScript 5.9.3, Zod 4.6.7; server/client MCP 2.4.0, node 2.1.2, express adapter 2.0.2 | Não usar exemplos SDK v1 ou instalar dependências novas sem necessidade |

## Portal: evidência local e remota

Checkout consultado somente para leitura: `C:/Users/Gerson Ribeiro/Documents/TEK/ProjetosTek/Testes/TDD/DOCS TDD - ERP`.

- `scripts/generate-knowledge.mjs:33` calcula SHA-256 sobre a concatenação, na ordem original do array, de `path + LF + content`, com LF entre documentos. O conteúdo inclui frontmatter e converte CRLF para LF antes do hash.
- O índice não publica SHA individual. Os Markdown são copiados, podendo preservar CRLF. É necessário normalizar CRLF antes de recalcular o hash do corpus.
- `llms.txt` remove frontmatter e aplica trim; portanto não substitui os Markdown na recomposição do hash.
- O hash abrange também documentos `hidden`. Nunca filtrar ou ordenar o array antes de verificá-lo.
- Leitura HTTP do [índice publicado](https://tdd-erp.teksystem.com.br/knowledge/index.json): 61 documentos, zero hidden, estados `em-uso` e `modelo`; `contentVersion` = `2e4d7f19eecfe5ef8656f543b9293e0b56bb4766f4a387e0eebf58e60b9da9fd`.
- Artefatos locais gerados: 61 documentos, 430403 bytes de Markdown normalizado; versão `9498ecf317307f3912f5044b9c4ecb4fba2ba366fcde81f5fde20b3250a0d4c3`. Uma recomposição somente de leitura confirmou igualdade com o índice local. Não foi feita recomposição do corpus remoto nesta pesquisa.
- As versões local e publicada diferem. Fixtures não devem depender de nenhuma delas, e o MCP deve consumir o portal configurado, não este checkout.

## SDK e harnesses

Context7: biblioteca resolvida `/modelcontextprotocol/typescript-sdk`, consulta versionada `/modelcontextprotocol/typescript-sdk/v2.4.0`. O SDK oferece `registerTool`, `registerPrompt`, `Client.listPrompts` e `Client.getPrompt`. Preservar validação de saída e separar erros de tool de erros protocolares de prompt. Fontes: [tools](https://github.com/modelcontextprotocol/typescript-sdk/blob/v2.4.0/docs/servers/tools.md), [prompts](https://github.com/modelcontextprotocol/typescript-sdk/blob/v2.4.0/docs/servers/prompts.md).

Context7: `/anomalyco/opencode`. O [código oficial de comandos](https://github.com/anomalyco/opencode/blob/dev/packages/core/src/plugin/command.ts) transforma prompts em `servidor:prompt`, associa argumentos por posição e envia as mensagens à conversa. É evidência do branch de desenvolvimento, não teste do executável instalado; confirmar o comportamento na versão usada durante UAT. A [documentação de comandos](https://opencode.ai/docs/commands/) descreve templates JSON em `commands` no V2; V1 usava `command`.

Configuração local do consumidor inspecionada apenas por nomes de chaves: `opencode/opencode.json`, `mcp.servers.tdd-erp4g`. Não presumir leitura do arquivo global nem imprimir credenciais.

Codex: [custom prompts](https://learn.chatgpt.com/docs/custom-prompts) permanecem documentados como depreciados e usam `/prompts:nome`; [skills](https://learn.chatgpt.com/docs/build-skills) são a alternativa recomendada, invocadas por `$nome` ou pelo seletor `/skills`. Nenhuma dessas fontes estabelece `/tdd-erp:tool` como sintaxe universal no Codex.

Ampliação solicitada durante o planejamento: comandos portáveis também para Claude Code e Antigravity. Context7 `/websites/code_claude` confirmou [prompts MCP do Claude Code](https://code.claude.com/docs/en/mcp) sob `/mcp__servidor__prompt` e [skills locais](https://code.claude.com/docs/en/skills) invocáveis por slash. Context7 `/websites/antigravity_google_cli` e a [documentação de skills](https://antigravity.google/docs/skills) confirmam skills em `.agents/skills` e chamada `/<skill-name>` no Antigravity. [Workflows antigos estão em migração](https://antigravity.google/docs/migration/workflows-to-skills/); usar skills como adaptador atual. Pesquisa documental não equivale a teste dos clientes instalados.

## Modelo de implementação

O catálogo local do Codex contém `gpt-6.2-sol` e effort `high`. A [documentação oficial desse modelo](https://developers.openai.com/api/docs/models/gpt-6.2-sol) confirma suporte a código, tools e MCP. A [orientação de seleção](https://developers.openai.com/api/docs/guides/model-selection) recomenda a família Sol para desenvolvimento corrente e reserva modelos maiores para complexidade superior. A seleção `high` para esta feature é julgamento de engenharia, não benchmark comparativo.

Não há evidência para fixar tamanho mínimo de pesos ou precisão mínima universal. Modelos hospedados não expõem ao cliente a escolha FP4/FP8/INT4/FP16. A recomendação local em implementation-prompt.md depende da qualidade do modelo base e dos gates da feature.
