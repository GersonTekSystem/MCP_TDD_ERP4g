# Handoff e prompt para implementação futura

Esta rodada entregou somente planejamento. O bloco abaixo é uma instrução para uma **nova execução**, quando o usuário decidir implementar; sua presença no arquivo não autoriza iniciar Execute agora.

## Recomendação de modelo e effort

Recomendado: **GPT-6.2 Sol, effort high**. É uma evolução de complexidade média-alta de engenharia, com 12 tarefas: a dificuldade está em snapshots concorrentes, cancelamento, preservação de contratos, limites UTF-8 e geração consistente de adaptadores. Não exige pesquisa aberta ou um modelo no runtime do MCP.

Referência de capacidade mínima prática: modelo de programação/raciocínio de porte intermediário forte, capaz de editar múltiplos arquivos, usar tools confiavelmente e depurar testes. **GPT-6.1 Sol em medium** é um candidato econômico a avaliar, não um piso empiricamente comprovado para este repositório. Para execução ponta a ponta com pouca supervisão, escolher GPT-6.2 Sol/high. Usar high também no verificador; xhigh apenas se houver falhas adversariais persistentes, sem elevar o padrão automaticamente.

Fundamento: [GPT-6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol), [GPT-6.1 Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol) e [orientação oficial de seleção](https://developers.openai.com/api/docs/guides/model-selection), consultados em 2026-11-26. A adequação a esta feature e o effort recomendado são julgamento de engenharia; não foi executado benchmark entre modelos. Confirmar disponibilidade no harness antes de selecionar; o cache local consultado contém GPT-6.2 Sol/high.

### Capacidade e formato dos pesos

O usuário esclareceu que deseja capacidade e precisão: FP4, FP8, INT4, FP16 etc. Essas duas escolhas não são equivalentes e não há um número de parâmetros ou formato que estabeleça sozinho a capacidade mínima desta feature.

| Cenário | Recomendação | Limite da recomendação |
| --- | --- | --- |
| GPT hospedado no Codex/OpenCode | Selecionar modelo e effort acima | FP4/FP8/INT4/FP16 não são controles expostos ao usuário desses modelos |
| Modelo local com pesos disponíveis | Começar com variante BF16/FP16 suportada como referência de qualidade | Não é uma exigência de memória ou hardware; não foi informado um modelo base ou GPU |
| Reduzir custo de inferência local | Avaliar FP8 ou INT8 da mesma família contra essa referência | Candidato conservador para experimentação; não é mínimo garantido ou equivalência entre formatos |
| FP4/INT4 local | Usar para execução autônoma somente após passar pelo benchmark da feature | Não recomendar como piso apenas pelo tamanho do modelo ou por compilar código |

**Mínimo verificável:** consegue completar testes de ranking literal, snapshot concorrente com erro/TTL, Unicode no limite, prompts tipados e equivalência dos adaptadores; passa gates e revisão independente sem enfraquecer testes. Não existe evidência nesta sessão para declarar que “32B em INT4” ou qualquer outro par seja suficiente. Não inventar contagem de parâmetros dos modelos hospedados nem escolher hardware sem informações.

Para avaliar modelo local, usar tarefas T4, T7 e T9/T11 como amostra material; comparar resultado e retrabalho com a referência. A escolha final de precisão é condicionada a esse resultado. Essa avaliação é orientação futura, não mais uma tarefa obrigatória do MCP.

## Prompt pronto para colar

```text
Implemente a feature knowledge-tools usando TLC Spec Driven até completar e verificar o escopo abaixo. Este é um novo pedido de implementação; aprovo os defaults técnicos documentados nesta SDD.

REPOSITÓRIO
C:\Users\Gerson Ribeiro\Documents\TEK\ProjetosTek\TekAgentsResources\MCPs\MCP_TDD_ERP4g

Trabalhe no checkout e branch atuais. Não crie branch/worktree de implementação. Reconcilie git status, branch, histórico e tarefas antes de editar. Preserve alterações existentes; não refaça tarefas comprovadamente concluídas. O MVP anterior já foi entregue e não é o alvo desta execução.
No fim do planejamento, HEAD era 2a56a65 e origin/master já estava em 9614c34, 19 commits adiante com deploy interno. Antes de T1, integre essa base na mesma branch por merge local, preservando os documentos desta feature. Se ainda estiverem sem commit, registre apenas estes artefatos SDD em um commit documental antes do merge. Essa reconciliação local está autorizada neste pedido futuro; não usar reset, stash ou rebase destrutivo. Releia AGENTS/CONSTITUTION/STATE após o merge, preserve AD-002/Jenkinsfile/ALLOWED_HOSTS e confira o próximo número de AD/versão (esperados AD-003/1.2.0). Reconte os testes; 15 era apenas o baseline anterior ao deploy.

LEITURA OBRIGATÓRIA
Ative a skill tlc-spec-driven conforme o catálogo do ambiente e leia suas instruções de Execute integralmente. Leia AGENTS.md, CONSTITUTION.md, .specs/STATE.md e, em .specs/features/knowledge-tools/:
spec.md, context.md, research.md, design.md, commands.md, tasks.md e test-plan.md.
Os documentos são o contrato completo; não dependa do histórico desta conversa. Consulte Context7 antes de usar APIs novas, respeitando as versões do package-lock. Não migre o SDK nem atualize dependências por iniciativa lateral.

ESCOPO
Entregar search_knowledge, get_knowledge_document e get_knowledge_context, preservando as quatro tools existentes. Corpus por índice/Markdown, cache em memória, hash agregado conforme gerador do portal, versões separadas, limites e algoritmos exatamente como no design.
Entregar catálogo canônico dos sete comandos, sete MCP Prompts e exportações equivalentes para OpenCode, Codex, Claude Code, Antigravity e formato portátil. Use as sintaxes reais por cliente. /tdd-erp:tool é ID lógico e alias OpenCode configurável; não prometa esse slash literal onde o harness exige outro namespace.
T1 atualiza explicitamente a constituição antes do código. Não alterar o portal nem arquivos gerados de conhecimento. Não adicionar banco, embeddings, LangChain, LLM em runtime, pipelines ou deploy.

EXECUÇÃO
Execute T1..T12 sequencialmente no agente principal; esta escolha dispensa a oferta de workers para lotes. Pode usar o verificador independente obrigatório ao final. Escolha detalhes mecânicos conforme o contrato sem perguntas repetidas. Interrompa somente por bloqueio real de credencial, acesso, conflito irreconciliável ou decisão de produto ausente; continue trabalho independente quando possível.
Testes nascem dos critérios. Mantenha somente tests/mcp-tools.test.ts e tests/core.integration.test.ts; acrescente agregações materiais e preserve cenários do MVP. Atualizar cardinalidade de quatro para sete é autorizado, mas asserções continuam exatas. Não criar testes que só espelham o código ou usar skip para passar.
Depois de cada tarefa, rode seu gate, atualize status/rastreabilidade e crie o commit atômico Conventional Commits previsto. Registre contagens e desvios. Não faça push nem deploy.

VERIFICAÇÃO
Execute lint, format:check, typecheck, npm test, build e commands:check. Gere adaptadores por commands:export; comprove idempotência e detecção de drift nos testes.
Execute docker:rebuild e smoke real em http://127.0.0.1:3100/mcp. Substituir o container local dedicado por esse fluxo faz parte desta entrega; preserve outros containers.
Teste tools/prompts pelo SDK e comprove chamadas reais e atalhos nos harnesses conforme test-plan. OpenCode usa a configuração efetivamente carregada, não presumidamente a global. Para adaptadores, use um consumidor temporário dentro do espaço de teste; não sobrescreva perfis pessoais ou arquivos de outros projetos. Use o servidor MCP já conectado quando disponível. Falta de interface/autenticação é um bloqueio de UAT a relatar, não motivo para fabricar prova.
Claude Code e Antigravity indisponíveis devem ficar marcados como runtime não verificado, mesmo com exportações/testes estruturais aprovados. Não instalar aplicativos/criar contas silenciosamente. Não confundir prompts/get ou menu visível com tools/call executado.

FECHAMENTO
Após T12, acione verificador independente conforme TLC. Use cópias temporárias para o sensor, preservando este checkout e sem git stash. Ele precisa rederivar a cobertura dos 38 requisitos, matar mutações comportamentais e registrar validation.md com evidências e limitações. Se o harness não suportar subagentes, siga o fallback fresh-eyes da skill e declare essa limitação.
Corrija falhas, reexecute os gates afetados e valide o estado pelo script validate_state.py da skill. Não marque a feature concluída com Docker/OpenCode/Codex obrigatórios pendentes. Preserve as distinções entre planejado, implementado e verificado.
Na entrega, informe arquivos/commits, gates, resultado do Docker, matriz dos quatro harnesses e exemplos de comandos utilizáveis. Não faça push sem nova autorização explícita.
```

## Como acionar

Selecionar o modelo/effort no harness e colar o bloco acima, ou pedir: “Execute integralmente o prompt de `.specs/features/knowledge-tools/implementation-prompt.md`”. A seleção do modelo é uma configuração do harness; escrever o nome do modelo no prompt não muda o motor em uso.
