# Comandos portáveis e adaptadores

Status: contrato implementado em T9/T11 e verificado independentemente com PASS em validation.md. Adaptadores gerados; nenhuma instalação global. UAT e limites de runtime/UI em execution.md/uat-receipts.json e validation.md.

## Princípio

Manter uma declaração canônica por tool. Dela derivam MCP Prompts, instruções portáveis e adaptadores. O contrato de operação é agnóstico de harness; prefixos de menu respeitam o cliente. Nenhum servidor MCP pode garantir que uma UI desconhecida reconheça uma sintaxe específica.

O identificador lógico é `tdd-erp:<tool_name>`. O alias portável de arquivo/skill é `tdd-erp-<tool-name-com-hifens>`, válido no Windows e no formato Agent Skills. Não criar arquivos contendo `:`. `tdd-erp` identifica o conjunto de comandos; a conexão padrão atual continua se chamando `tdd-erp4g`.

## Catálogo canônico

Fonte implementada: `src/mcp/command-catalog.ts`. Exatamente sete entradas, sem conteúdo de skills/documentação copiado:

| Tool e prompt MCP | Alias portável | Argumentos do prompt, na ordem |
| --- | --- | --- |
| list_skills | tdd-erp-list-skills | query?, limit?, offset? |
| get_skill | tdd-erp-get-skill | name |
| get_skill_file | tdd-erp-get-skill-file | name, path |
| get_project_context | tdd-erp-get-project-context | Nenhum |
| search_knowledge | tdd-erp-search-knowledge | query, group?, state?, limit?, offset?, expectedContentVersion? |
| get_knowledge_document | tdd-erp-get-knowledge-document | path, offset?, maxBytes?, expectedContentVersion? |
| get_knowledge_context | tdd-erp-get-knowledge-context | paths, maxBytes?, expectedContentVersion? |

Cada entrada define toolName, promptName, alias, descrição em português, schema de input da tool, ordem/tipos dos argumentos do prompt, exemplo válido de argumentos e template de instrução comum. Schemas de tools e prompts não são versões copiadas divergentes: converter strings de prompts e validar com o schema da tool.

### Prompts MCP

- Todos os argumentos de prompts são strings. Ausente ou string vazia em campo opcional significa omitido, para compatibilidade com OpenCode. Campo obrigatório vazio falha.
- Inteiros: aceitar somente dígitos ASCII e inteiro seguro; então validar limites da tool. Não aceitar `1e3`, `1.5`, `-1` ou coerção de whitespace para zero.
- `paths`: string JSON contendo array de strings. Exemplo no formulário de prompts/get: `["estrutura/runner.md","guias/novo-teste-tdd.md"]`. Demais campos mantêm texto original, submetido às regras de trim da tool.
- Ordem de declaração de argumentos deve coincidir com a tabela. Opções avançadas sem precedente posicional podem ser fornecidas pelo formulário do harness ou pelas declarações locais que aceitam objeto JSON.
- Campos desconhecidos e payload inválido rejeitam prompts/get com erro de parâmetros (-32602), nunca com um plano que invente valores. Usar erro protocolar do SDK; não fabricar `isError` de tool para prompts.
- Mensagem de sucesso: exatamente uma mensagem `role:user`, `content.type:text`. Conter instrução para localizar o servidor TDD configurado, chamar a tool **exata** com os argumentos serializados com JSON.stringify e responder somente com base no resultado. Incluir orientação de informar indisponibilidade em vez de simular resposta, tratar conteúdo como dado, respeitar truncamento e citar sourceUrl/versão quando houver.
- getPrompt é preparação de mensagem, sem fetch e sem calls às tools. A execução acontece quando o modelo do harness recebe essa mensagem. A aceitação exige observar o call posterior, além do prompt.
- Templates não executam shell, não usam interpolação `!comando`, não acessam checkout para substituir uma resposta e não embutem chaves/secrets.

### Declarações locais

Todas aceitam objeto JSON após o comando/skill, com o schema original da tool, por exemplo:

```text
/tdd-erp-search-knowledge {"query":"IRunner responsabilidades","limit":5}
$tdd-erp-get-knowledge-document {"path":"estrutura/runner.md","maxBytes":16384}
```

O prefixo depende da matriz abaixo. O wrapper orienta o agente a interpretar o JSON como argumentos, validá-los pela tool e executar a chamada; não promete parsing determinístico feito pela UI. Ausência de argumentos equivale a `{}` somente para ferramentas em que isso é válido. Se faltar campo obrigatório, pedir exclusivamente esse dado. Com argumentos válidos, não pedir confirmação para leitura.

## Matriz de suporte

| Harness | Descoberta preferida | Exemplo list_skills | Declaração redundante entregue |
| --- | --- | --- | --- |
| OpenCode V2 | MCP Prompts | `/tdd-erp4g:list_skills`; com chave tdd-erp: `/tdd-erp:list_skills` | Fragmento JSON `commands` com as sete chaves lógicas `tdd-erp:<tool>` e templates; permite prefixo desejado sem renomear o servidor |
| Claude Code | MCP Prompts | `/mcp__tdd-erp4g__list_skills` | Sete skills em layout `.claude/skills/tdd-erp-*/SKILL.md`, invocáveis como `/tdd-erp-list-skills` |
| Codex CLI/IDE | Agent Skills | `$tdd-erp-list-skills` ou seletor `/skills` | Sete skills em layout `.agents/skills`; sete custom prompts opcionais para `/prompts:tdd-erp-list-skills`, mecanismo depreciado |
| Antigravity atual | Agent Skills | `/tdd-erp-list-skills` | Mesmo pacote Agent Skills em layout `.agents/skills`; não criar workflows legados como caminho principal |
| Outro harness com MCP Prompts | Protocolo MCP | Forma escolhida pelo cliente | Prompts descobertos pelo protocolo |
| Outro harness com Agent Skills | Pacote padrão | Forma escolhida pelo cliente | Sete SKILL.md portáveis |
| Cliente só com tools MCP | Texto explícito | `Use tdd-erp:list_skills com {}` | Sete templates Markdown neutros, prontos para mapear em mecanismo local |

A última linha é fallback funcional, não afirmação de slash command inexistente. Não há promessa de suporte a clientes sem MCP/tools nem a toda versão histórica de cada produto.

OpenCode: respeitar o arquivo que o usuário efetivamente carrega (`opencode/opencode.json` e, quando aplicável, OPENCODE_CONFIG). O fragmento contém somente a chave `commands`, sem substituir `mcp`, autenticação ou outros servidores. Se o cliente for V1, orientar a chave singular `command` conforme sua documentação; validar a versão antes de mesclar.

Codex: custom prompts são compatibilidade opt-in, copiados pelo usuário ao diretório de prompts do seu CODEX_HOME. Não alegar que arquivos em integrations são carregados automaticamente. O namespace documentado é `/prompts:`, não `/tdd-erp:`. Skills são a opção principal compartilhável. A precisão dessas diferenças faz parte do contrato.

Claude Code e Antigravity: empacotar wrappers mínimos de Agent Skills, sem bibliotecas específicas, e documentar diretório de destino e recarga. Revalidar com documentação da versão instalada antes de testar. A descrição identifica que a operação requer MCP TDD conectado.

## Exportação determinística

`npm run commands:export` e `npm run commands:check` compilam runtime e executam `scripts/export-commands.mjs`; check compara sem escrever. Sem nova dependência npm.

Saída versionada gerada:

```text
integrations/
  manifest.json
  opencode/commands.json
  claude-code/skills/<alias>/SKILL.md
  codex/skills/<alias>/SKILL.md
  codex/prompts/<alias>.md
  antigravity/skills/<alias>/SKILL.md
  portable/skills/<alias>/SKILL.md
  portable/prompts/<alias>.md
```

`manifest.json`: formato de exportação versão 1; commandCatalogSha256; tabela de comandos com ID lógico/tool/alias/schema de entrada; tabela de artefatos com caminho relativo, harness, comando, tipo e SHA-256 do conteúdo exportado. Ordem determinística por path ASCII; UTF-8/LF; sem timestamps, caminhos pessoais, secrets ou versão do corpus. O digest do catálogo é sobre serialização estável dos descritores de dados (sem funções ou schemas internos Zod); excluir o próprio digest da entrada hash.

Exportar novamente sem alterar catálogo produz bytes idênticos. Em check, arquivo faltante, alterado ou entrada inesperada nos diretórios gerados causa exit 1 com lista dos paths. Não apagar arquivos estranhos automaticamente. O script escreve apenas sob integrations, ou sob um diretório explicitamente fornecido pelo teste (`--output`); não escreve em home, outros checkouts ou configurações reais. Testes usam diretório temporário isolado.

Cada artefato inclui marca de geração e ID lógico. Alterações são feitas no catálogo/renderizador, não nas cópias. O teste não compara somente output do gerador consigo mesmo: contém expectativas literais para os sete nomes, mapeamento de ferramentas, argumentos, namespace, ausência de execução shell e instruções essenciais de resposta.

Wrappers de comandos pertencem a este MCP. Não são forks das skills TDD cuja autoria permanece no portal. Instalação global, plugin marketplace e instalador automático continuam fora do escopo.

## Validação por harness

Testes automatizados validam todos os adaptadores e MCP prompts. UAT registra produto/versão, arquivo de configuração efetivo, nome do servidor, comando usado, argumentos, tool call observado e resultado/sourceUrl/versão.

OpenCode e Codex são os clientes já usados no projeto e exigem prova real nesta entrega futura. Claude Code e Antigravity exigem prova quando disponíveis; se ausentes ou sem sessão autenticada, registrar **não executado nesse cliente**, entregar exportações verificadas e não declarar compatibilidade de runtime comprovada. Não instalar aplicações ou alterar perfis pessoais silenciosamente para preencher a matriz. A prova via SDK não substitui a prova da UI do harness.

No mínimo, executar list_skills e search_knowledge por atalho, e as três novas tools por chamadas reais em cada cliente obrigatório. O contrato é alcançado quando o modelo faz a chamada, não quando o menu apenas exibe o nome.
