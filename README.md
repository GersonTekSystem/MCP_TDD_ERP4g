# MCP TDD ERP4g

Servidor MCP remoto, somente leitura, para skills e conhecimento do [DOCS TDD ERP](https://tdd-erp.teksystem.com.br/). Usa TypeScript, Streamable HTTP e o SDK oficial MCP. A autoria permanece no portal. O MCP verifica hashes e limites antes de entregar conteúdo; sete prompts e adaptadores locais orientam o agente a chamar as sete tools.

## Tools

| Tool | Resultado |
| --- | --- |
| `list_skills` | Lista, filtra e pagina as skills disponíveis. |
| `get_skill` | Retorna o `SKILL.md`, o manifesto de arquivos e o download publicado. |
| `get_skill_file` | Retorna um arquivo declarado pela skill após verificar sua integridade. |
| `get_project_context` | Retorna o `AGENTS.md` publicado para o projeto. |
| `search_knowledge` | Busca lexical em path, título, descrição, headings e corpo; filtros `group`/`state`, paginação e excerpt. |
| `get_knowledge_document` | Lê um Markdown por `path`, com `offset` em pontos de código e `maxBytes` em UTF-8. |
| `get_knowledge_context` | Reúne até dez paths, deduplicados em ordem, dentro de um orçamento agregado. |

Skills incluem `sourceUrl`, `catalogVersion` e `catalogFetchedAt`. Knowledge inclui `sourceUrl`, `contentVersion`, `knowledgeFetchedAt` e `integrity: "corpus-sha256"`. As versões pertencem a famílias independentes e não são comparáveis. O endpoint MCP é `/mcp`; `/health` comprova apenas que o processo está ativo.

Exemplo de sequência de chamadas MCP (objetos de argumentos):

```json
{"tool":"search_knowledge","arguments":{"query":"IRunner","limit":5}}
{"tool":"get_knowledge_document","arguments":{"path":"estrutura/runner.md","maxBytes":16384,"expectedContentVersion":"<contentVersion da busca>"}}
{"tool":"get_knowledge_context","arguments":{"paths":["estrutura/runner.md","guias/novo-teste-tdd.md"],"maxBytes":24576,"expectedContentVersion":"<contentVersion da busca>"}}
```

Use paths efetivamente retornados pela busca. `expectedContentVersion` é opcional, mas permite encadear leituras coerentes. Se houver `KNOWLEDGE_VERSION_MISMATCH`, repita a busca e use sua versão nova. Para continuar uma página, envie `nextOffset` como `offset` mantendo a versão. `truncated` e `omittedPaths` indicam conteúdo parcial; não o apresente como completo. `DOCUMENT_NOT_FOUND` cobre paths ausentes e ocultos.

A busca exige todos os tokens normalizados, sem acentos/case, e ordena por score decrescente e path ASCII; filtros são exatos. Defaults: busca `limit=10`, `offset=0` (máximo 50); documento `offset=0`, `maxBytes=16384`; contexto `maxBytes=24576`. Os dois limites de conteúdo aceitam 1024..65536 bytes. Excerpts têm até 200 pontos de código. Cite a `sourceUrl` do documento e sua `contentVersion` ao responder.

Na primeira consulta knowledge, o processo baixa o índice e todos os documentos, inclusive ocultos, para validar o SHA-256 agregado com CRLF normalizado para LF. Os ocultos nunca aparecem nas respostas. São até quatro downloads simultâneos, índice/documento até 2 MiB, corpus até 16 MiB e prazo total de 30 s, além do timeout individual configurado. Startup, health e descoberta de tools/prompts não carregam o corpus. O cache em memória usa TTL e uma carga compartilhada por processo; expiração seguida de falha não serve snapshot antigo. Skills continuam operando se knowledge falhar.

## Executar com Docker

Pré-requisitos: Docker com o daemon ativo, Node.js 24 e npm instalados no host.

Na primeira execução ou depois de alterar o código, construa a imagem, substitua o container homônimo, aguarde o health check e execute o smoke live:

```powershell
npm ci
npm run docker:rebuild
```

O comando publica o MCP em `127.0.0.1:3100`. Depois de reiniciar a máquina, reutilize o mesmo container:

```powershell
npm run docker:start
```

Os comandos equivalentes, sem os atalhos npm, são:

```powershell
docker build -t mcp-tdd-erp4g:dev .
docker rm -f mcp-tdd-erp4g
docker run -d --name mcp-tdd-erp4g -p 127.0.0.1:3100:3000 mcp-tdd-erp4g:dev
npm run smoke -- http://127.0.0.1:3100/mcp live
```

A publicação `127.0.0.1:3100:3000` mantém o MVP acessível apenas na máquina local. A imagem executa como usuário `node`, contém somente dependências de produção e não exige volume do checkout. `docker:rebuild` remove somente o container chamado `mcp-tdd-erp4g`; se o smoke falhar, ele mantém o container em execução para diagnóstico.

Instale as dependências de desenvolvimento e valide a conexão real com o cliente oficial MCP:

```powershell
npm ci
npm run smoke -- http://127.0.0.1:3100/mcp live
```

O smoke exige exatamente sete tools e sete prompts, chama as quatro tools de skills e busca/lê/agrega um documento encontrado por `IRunner`. Obtém os sete prompts com argumentos válidos. Confere envelopes, integridade e coerência de versão dentro de cada família. A saída identifica `catalogVersion` e `contentVersion` separadamente. Mantém as formas `<url> [fixture|live]` e `--url <url> --mode <fixture|live>`.

## Conectar ao OpenCode 2.x

No OpenCode 2.3.0, adicione o servidor dentro de `mcp.servers`. O exemplo validado usa o arquivo `opencode/opencode.json` do projeto:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "tdd-erp4g": {
        "type": "remote",
        "url": "http://127.0.0.1:3100/mcp",
        "oauth": false,
        "disabled": false
      }
    }
  }
}
```

Como `opencode/opencode.json` não é um dos caminhos descobertos automaticamente, registre seu caminho absoluto no serviço de fundo e reinicie-o:

```powershell
opencode service set env OPENCODE_CONFIG "C:\caminho\do\projeto\opencode\opencode.json"
opencode service restart
opencode mcp list
```

O MCP local não exige `headers`. O status esperado é `tdd-erp4g connected`. Se preferir a descoberta automática, use `opencode.json` na raiz do projeto, `.opencode/opencode.json` ou o arquivo global indicado por `opencode debug paths`.

## Conectar ao Codex

Registre o mesmo endpoint Streamable HTTP pela CLI:

```powershell
codex mcp add tdd-erp4g --url http://127.0.0.1:3100/mcp
codex mcp get tdd-erp4g
codex mcp list
```

A configuração é global e compartilhada pela CLI e pela extensão. Abra uma nova sessão do Codex depois de adicionar o servidor. Para uma execução isolada sem editar a configuração pessoal, `codex exec --ephemeral --ignore-user-config -c mcp_servers.tdd-erp4g.url=http://127.0.0.1:3100/mcp` mantém o endpoint apenas nessa invocação; inclua `-C <consumidor>` e seu prompt. A autenticação existente continua sendo usada.

## Prompts e comandos portáveis

O servidor anuncia sete prompts com os mesmos nomes das tools. `prompts/get` prepara exatamente uma mensagem user, sem consultar o portal nem executar tools. O modelo do cliente precisa fazer a chamada posterior. Todos os argumentos de prompt são strings; opcionais ausentes ou vazios são omitidos. Inteiros aceitam somente dígitos ASCII e limites da tool. `paths` recebe um array JSON como string. Campos desconhecidos ou valores inválidos retornam erro de parâmetros `-32602`.

```text
/tdd-erp4g:list_skills
/tdd-erp4g:search_knowledge IRunner
```

Esses exemplos são do OpenCode. O prefixo vem da chave do servidor: com chave `tdd-erp`, o primeiro é `/tdd-erp:list_skills`. A ordem posicional é a de [commands.md](.specs/features/knowledge-tools/commands.md); para opções avançadas, use formulário de argumentos ou o adaptador JSON.

Gere ou confira as declarações a partir do catálogo único:

```powershell
npm run commands:export
npm run commands:check
```

O gerador escreve somente em `integrations/`. Check compara bytes, arquivos faltantes e entradas inesperadas, termina com exit 1 em drift e não escreve. Não apaga arquivos estranhos. `manifest.json` registra os sete IDs, schemas, SHA-256 do catálogo e dos artefatos, sem versão do corpus ou timestamps. Não edite as cópias geradas. Os wrappers pertencem a este MCP e não copiam as skills TDD do portal. Nenhum arquivo é instalado automaticamente no computador.

| Cliente | Instalação explícita no consumidor | Invocação |
| --- | --- | --- |
| OpenCode V2 | Mescle apenas `commands` de `integrations/opencode/commands.json` no arquivo efetivamente carregado; preserve `mcp`, provedores e autenticação. | `/tdd-erp:search_knowledge {"query":"IRunner","limit":5}`; prompts MCP usam a chave do servidor. |
| Codex CLI/IDE | Copie as sete pastas de `integrations/codex/skills` para `<consumidor>/.agents/skills`; inicie nova sessão. | `$tdd-erp-list-skills {}` e `$tdd-erp-search-knowledge {"query":"IRunner"}`, ou seletor `/skills`. |
| Claude Code | Copie as sete pastas de `integrations/claude-code/skills` para `<consumidor>/.claude/skills`; recarregue/inicie nova sessão. | `/tdd-erp-list-skills {}`; MCP Prompts: `/mcp__tdd-erp4g__list_skills`. |
| Antigravity atual | Copie as sete pastas de `integrations/antigravity/skills` para `<consumidor>/.agents/skills`; recarregue skills/inicie nova sessão. | `/tdd-erp-list-skills {}`. |
| Outro cliente | `integrations/portable/skills` contém Agent Skills; `portable/prompts` contém Markdown neutro para mapear no mecanismo local. | Sintaxe escolhida pelo cliente; se só houver tools, peça a chamada exata com JSON. |

As declarações locais aceitam um objeto JSON após a invocação; o modelo interpreta os argumentos e a tool valida o schema. Sem campo obrigatório, o wrapper pede somente esse dado. Com leitura válida, não pede confirmação. OpenCode V1 usa `command`, singular; confira a versão antes de mesclar. No OpenCode 2.3.0, respeite `opencode/opencode.json` e `OPENCODE_CONFIG` quando usados, em vez de pressupor configuração global.

Codex também recebe sete templates em `integrations/codex/prompts`. São compatibilidade opt-in **depreciada**, copiados explicitamente para o diretório `prompts` de `CODEX_HOME`, com namespace `/prompts:tdd-erp-list-skills`. Prefira Agent Skills; arquivos em integrations não são carregados automaticamente. Consulte a documentação oficial de [skills](https://learn.chatgpt.com/docs/build-skills) e [custom prompts](https://learn.chatgpt.com/docs/custom-prompts).

Para parar e remover o container:

```powershell
docker stop -t 10 mcp-tdd-erp4g
docker rm mcp-tdd-erp4g
```

## Servidor interno

O MCP roda no servidor do Jenkins (SRV15VM) em `http://192.168.254.230:3100/mcp`. Ele atende a rede interna e a VPN, sem autenticação (AD-002).

Conecte o Claude Code e confira o status `connected`:

```powershell
claude mcp add --transport http tdd-erp4g http://192.168.254.230:3100/mcp
claude mcp list
```

No Codex, use `codex mcp add tdd-erp4g --url http://192.168.254.230:3100/mcp`. No OpenCode, use o exemplo de [Conectar ao OpenCode 2.x](#conectar-ao-opencode-2x) com essa `url`.

O [Jenkinsfile](Jenkinsfile) publica cada commit da `master` em quatro estágios. As outras branches rodam só o primeiro.

1. Testes: `npm ci`, `lint`, `format:check`, `typecheck` e `test`.
2. Imagem: `docker build` com o label `org.opencontainers.image.revision` do commit.
3. Deploy: [scripts/deploy-interno.sh](scripts/deploy-interno.sh) recria o container `mcp-tdd-erp4g` com `--restart always`, porta `3100`, `ALLOWED_HOSTS=192.168.254.230`, 256 MiB de memória e logs de 3 arquivos de 10 MB. Se a versão nova não ficar `healthy` em 60 s, o script volta a imagem anterior e o build falha.
4. Smoke: `node scripts/smoke.mjs http://192.168.254.230:3100/mcp live`.

Para voltar uma versão já publicada, reverta o commit na `master`. O pipeline publica o revert como qualquer outro commit, porque o servidor só recebe deploy pelo Jenkinsfile (AD-002).

## Catálogo e configuração

A documentação e o MCP podem operar em domínios distintos. `CATALOG_BASE_URL` identifica a origem HTTP consultada pelo MCP; ela não precisa coincidir com o domínio em que o container será publicado. A origem deve expor `/skills/index.json` e os caminhos declarados nesse catálogo.

| Variável | Padrão | Regra |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | `127.0.0.1` ou `0.0.0.0`; a imagem define `0.0.0.0`. |
| `PORT` | `3000` | Inteiro de 1 a 65535. |
| `CATALOG_BASE_URL` | `https://tdd-erp.teksystem.com.br/` | Origem HTTP(S) na raiz, sem credenciais, query ou fragmento. |
| `CATALOG_ALLOW_HTTP` | `false` | Use `true` apenas para uma origem HTTP controlada. |
| `CATALOG_CACHE_TTL_SECONDS` | `300` | Inteiro de 0 a 3600. |
| `UPSTREAM_TIMEOUT_MS` | `10000` | Inteiro de 100 a 60000. |
| `ALLOWED_ORIGINS` | vazio | Origens de clientes web, exatas e separadas por vírgula. |
| `ALLOWED_HOSTS` | vazio | Hostnames extras aceitos no cabeçalho `Host`, separados por vírgula, sem porta ou esquema. `127.0.0.1`, `localhost` e `[::1]` são sempre aceitos. |

Exemplo com catálogo em outro domínio:

```powershell
docker run -d --name mcp-tdd-erp4g `
  -p 127.0.0.1:3000:3000 `
  -e CATALOG_BASE_URL=https://docs.exemplo.com/ `
  mcp-tdd-erp4g:dev
```

O arquivo [.env.example](.env.example) contém todas as variáveis. O MCP não implementa autenticação ou quotas. O [servidor interno](#servidor-interno) atende a rede interna por `ALLOWED_HOSTS`; uma publicação fora dela exige essa camada.

## Desenvolvimento e testes

```powershell
npm ci
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

Há exatamente dois arquivos de teste. `tests/mcp-tools.test.ts` valida as sete tools e sete prompts com cliente oficial e transporte em memória. `tests/core.integration.test.ts` valida configuração, HTTP limitado, snapshots, integridade, Streamable HTTP, smoke e geração/check dos adaptadores em diretório temporário. A suíte padrão não depende do portal público; apenas o smoke `live` e o UAT consultam a origem real. Execute também `npm run commands:check` para detectar drift dos artefatos gerados.

## Evidência local da evolução knowledge

Em 2026-11-27, `docker:rebuild` e smoke live passaram no container local, como usuário `node`, saudável e publicado somente em `127.0.0.1:3100`. OpenCode 2.3.0 e Codex CLI 0.172.0 executaram `list_skills`, `search_knowledge`, `get_knowledge_document` e `get_knowledge_context` com chamadas reais ao MCP. As leituras encadearam a versão da busca; o documento selecionado retornou 5457 bytes completos.

| Cliente | Adaptadores / testes estruturais | Descoberta e acionamento comprovados | Runtime |
| --- | --- | --- | --- |
| OpenCode 2.3.0 | Gerados / aprovados | Sete MCP prompts e sete aliases; `session.command` acionou os comandos de listagem/busca e os aliases JSON de documento/contexto. O modelo chamou as quatro tools. | Aprovado na engine de comandos; UI visual não observada. |
| Codex CLI 0.172.0 | Gerados / aprovados | Skills `$tdd-erp-*` em consumidor temporário; sessão `exec --ephemeral` fez as quatro chamadas. | Aprovado na CLI; UI do seletor não observada. |
| Claude Code | Gerados / aprovados | Não executado nesse cliente; CLI/app não encontrados. | Não verificado. |
| Antigravity | Gerados / aprovados | UI instalada/em execução, sem consumidor MCP isolado testado; inspeção opcional da UI travou e foi interrompida. | Não verificado. |

Os [recibos sanitizados](.specs/features/knowledge-tools/uat-receipts.json) registram versões, comandos, argumentos, chamadas, fontes, resultados e hashes dos logs brutos locais. Não contêm credenciais nem conteúdo documental copiado. Não houve instalação global de wrappers, alteração de configuração pessoal, push ou deploy interno. A [verificação independente](.specs/features/knowledge-tools/validation.md) passou em 2026-11-27: 38/38 critérios, 39 testes e cinco mutações comportamentais detectadas, preservando os limites de runtime/UI da matriz.

Para executar sem Docker:

```powershell
npm run build:runtime
$env:HOST = '127.0.0.1'
$env:PORT = '3000'
npm start
```

## Diagnóstico

```powershell
docker ps --filter name=mcp-tdd-erp4g
docker inspect mcp-tdd-erp4g --format '{{.State.Status}}|{{.State.Health.Status}}'
docker logs mcp-tdd-erp4g
```

- Se o nome já estiver reservado por um container parado ou em estado `Created`, remova-o antes de executar outro:

  ```powershell
  docker rm -f mcp-tdd-erp4g
  ```

- Se a porta 3000 estiver ocupada, publique o MCP em outra porta do host e mantenha a porta 3000 do container:

  ```powershell
  docker run -d --name mcp-tdd-erp4g -p 127.0.0.1:3100:3000 mcp-tdd-erp4g:dev
  npm run smoke -- http://127.0.0.1:3100/mcp live
  ```

- `docker run <id-do-container>` tenta localizar uma imagem com esse nome. Para reutilizar um container existente, use `docker start <nome-ou-id>`.
- Um redirect para Grafana ou outro serviço indica que a porta do host aponta para esse serviço, não para o MCP.
- Se `/health` falhar, confira porta, bind e logs de inicialização.
- Se `/health` passar e o smoke falhar, confira a origem do catálogo, seus hashes e o acesso HTTPS do container.
- `UPSTREAM_TIMEOUT`, `UPSTREAM_TOO_LARGE`, `UPSTREAM_REDIRECT` e `INTEGRITY_MISMATCH` indicam falhas controladas na leitura do catálogo.
- Knowledge também pode retornar `KNOWLEDGE_INDEX_INVALID`, `CONTENT_ENCODING_INVALID`, `KNOWLEDGE_INTEGRITY_MISMATCH`, `UPSTREAM_TOO_LARGE` ou `KNOWLEDGE_VERSION_MISMATCH`. Confira origem, tamanho, publicação atômica do corpus e versão esperada. Não use conteúdo parcial de uma carga com falha.
- Uma requisição de navegador com `Origin` precisa constar exatamente em `ALLOWED_ORIGINS`; clientes nativos podem omitir o cabeçalho.

## Limites do MVP

O servidor fornece conteúdo para o agente e não executa scripts, baixa ZIPs, grava arquivos nem instala skills no computador do cliente. A instalação automática no diretório local de skills exige uma integração local futura. O cache fica em memória e não há fallback offline, autenticação, rate limiting, painel, banco ou suporte a múltiplos catálogos.

## Especificação

- [Constituição](CONSTITUTION.md)
- [Estado e decisões](.specs/STATE.md)
- [Requisitos](.specs/features/skills-mcp-mvp/spec.md)
- [Desenho](.specs/features/skills-mcp-mvp/design.md)
- [Tarefas](.specs/features/skills-mcp-mvp/tasks.md)
- [Plano de testes](.specs/features/skills-mcp-mvp/test-plan.md)
- [Evolução knowledge: requisitos](.specs/features/knowledge-tools/spec.md), [comandos](.specs/features/knowledge-tools/commands.md) e [execução](.specs/features/knowledge-tools/execution.md)
