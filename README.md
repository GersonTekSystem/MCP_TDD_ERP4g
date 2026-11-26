# MCP TDD ERP4g

Servidor MCP remoto, somente leitura, que publica as skills do catálogo do [DOCS TDD ERP](https://tdd-erp.teksystem.com.br/). O serviço usa TypeScript, Streamable HTTP e o SDK oficial MCP. A documentação permanece responsável pelo conteúdo; o MCP consulta o catálogo, verifica tamanho e SHA-256 e entrega os arquivos sob demanda.

## Tools

| Tool | Resultado |
| --- | --- |
| `list_skills` | Lista, filtra e pagina as skills disponíveis. |
| `get_skill` | Retorna o `SKILL.md`, o manifesto de arquivos e o download publicado. |
| `get_skill_file` | Retorna um arquivo declarado pela skill após verificar sua integridade. |
| `get_project_context` | Retorna o `AGENTS.md` publicado para o projeto. |

Todas as respostas de sucesso incluem `sourceUrl`, `catalogVersion` e `catalogFetchedAt`. O endpoint MCP é `/mcp`; `/health` comprova apenas que o processo está ativo.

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

O smoke lista as quatro Tools, escolhe uma skill publicada e chama `list_skills`, `get_skill`, `get_skill_file` e `get_project_context`. Ele termina com código diferente de zero se faltar uma Tool, houver envelope inválido, erro MCP, divergência de snapshot ou conteúdo sem integridade confirmada.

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

A configuração é global e compartilhada pela CLI e pela extensão. Abra uma nova sessão do Codex depois de adicionar o servidor. A validação desta entrega chamou `list_skills` pelo OpenCode e pelo Codex e recebeu o mesmo catálogo.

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

Cada deploy bem-sucedido deixa no servidor as imagens `mcp-tdd-erp4g:atual` e `mcp-tdd-erp4g:anterior`. Para voltar à anterior, rode a partir de um checkout, num shell POSIX (Git Bash ou WSL):

```bash
ssh <usuario>@192.168.254.230 sh -s mcp-tdd-erp4g:anterior < scripts/deploy-interno.sh
```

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

Há exatamente dois arquivos de teste. `tests/mcp-tools.test.ts` valida individualmente as quatro Tools usando o cliente oficial e transporte em memória. `tests/core.integration.test.ts` valida configuração, manifesto, HTTP limitado, cache, integridade, Streamable HTTP e o componente do smoke com servidores controlados. A suíte padrão não depende do portal público; apenas o smoke no modo `live` consulta a origem real.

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
