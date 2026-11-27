# Plano de testes: knowledge e comandos

Status: plano original executado em T2..T12; 14 testes unitários e 25 de integração aprovados, além de Docker/UAT. Evidências em execution.md/uat-receipts.json; verificação independente pendente.

## Organização

Manter **exatamente dois arquivos**: `tests/mcp-tools.test.ts` e `tests/core.integration.test.ts`. Usar node:test, assert/strict e SDK oficial já instalados. Helpers/fixtures pequenos ficam nesses arquivos; não criar terceiro arquivo `*.test.*`/`*.spec.*`. O smoke e o exportador são utilitários operacionais, não uma nova suíte.

Baseline documental: 4 testes unitários e 11 de integração no MVP. Recontar na execução. Preservar os cenários, mesmo que seja necessário atualizar a expectativa explícita de quatro para sete tools. Não substituir uma asserção de conjunto exato por `>=4`. A quantidade final não é meta; a cobertura de contratos é.

## Fixture lexical independente

Valores fixos, sem importar normalizador, scorer ou gerador de hash de produção para calcular expectativas:

| path | title | description | headings | content (LF) | hidden |
| --- | --- | --- | --- | --- | --- |
| estrutura/runner.md | IRunner arquitetura | Fluxo de execução | Lote; Capturas | `# IRunner\nO lote usa capturas e execução.\n` | false |
| units/asserts.md | Asserts | Capturas e validação | Contrato | `# Asserts\nA execução compara resultados.\n` | false |
| guias/oculto.md | Execução secreta | Interno | Interno | `# Oculto\nexecução\n` | true |

grupo corresponde ao primeiro segmento; state `em-uso` nos visíveis. A fixture HTTP calcula o digest do texto literal composto na ordem acima usando node:crypto, independentemente da implementação. Digest literal precomputado para esse corpus, nessa ordem e com LF final em cada documento: `1b868f5f43d39348634afc0194c00dec9d85085e12ee00e8cce546f624fe7749`. Incluir essa asserção para impedir que fixture e produção compartilhem o mesmo erro de montagem.

Resultados normativos:

- `query="EXECUÇÃO"`: runner score 3, asserts score 1; oculto ausente; total=2.
- `query="capturas execução"`: runner score 7, asserts score 3.
- `query="IRunner"`: runner score 6. `query="runner"`: encontra por path, score 1.
- `query="resultados"`: somente asserts, score 1, excerpt `A execução compara resultados.`.
- `query="execucao execucao"`: mesmos scores da query de um token.
- `query="capturas inexistente"`: zero resultados, total=0 e nextOffset=null.
- `group="units"`, query execução: somente asserts. Filtro diferente por case não encontra.
- `limit=1`: página zero runner,nextOffset=1; página um asserts,nextOffset=null; offset 2 vazio.
- Fixture adicional com scores iguais em `estrutura/a.md` e `estrutura/b.md`: a antes de b, independentemente da ordem no índice.

## Agregações unitárias

| Grupo | Validações observáveis | Requisitos |
| --- | --- | --- |
| U1 search_knowledge | Scores literais acima; acentos, tokens, filtros, hidden, desempate, paginação, excerpt 200 pontos de código, vazio | KNW-11/12/13/14/15/16 |
| U2 get_knowledge_document | Metadata/sourceUrl/hash; prefixo por bytes; offsets em pontos de código; ausência/hidden; offset final/além; UTF-8; versão esperada | KNW-11/12/17/18 |
| U3 get_knowledge_context | Ordem, dedup, inexistência antes de compor, budget total, omitidos, documento vazio e truncamento explícito | KNW-11/12/19/20/21 |
| U4 protocolo | Sete nomes exatos e schemas; inputs inválidos sem repository call; outputSchema; igualdade text/structuredContent; logs sem dados; regressão das quatro tools | KNW-01/02/12/22/28 |
| U5 prompts | Sete nomes/argumentos ordenados; conversão numérica, opcionais vazios, paths JSON; mensagem com tool/args literais; erro -32602; zero HTTP/tool calls | KNW-23/24/25 |

Testar as novas tools individualmente, cada uma em agregação própria no mesmo arquivo. Antes de T8, testar o serviço diretamente; em T8, exercitar os contratos pelo SDK InMemoryTransport sem remover as expectativas.

### Orçamento e Unicode

Documento A = `a` repetido 1023 vezes + `😀` + `fim`. Com maxBytes=1024 e offset=0, retornam 1023 bytes; nextOffset=1023. A próxima página começa no emoji, sem perda ou replacement character. Hash/totalBytes pertencem ao documento inteiro.

Para contexto, paths `[A,A,B]`, maxBytes=1024, B=`é`: A retorna prefixo 1023 bytes e B fica em omittedPaths pois não cabe em 1 byte. Com B=`b`, B cabe e usedBytes=1024; truncated global continua true por A parcial. Documento vazio posterior deve constar mesmo com saldo zero. Toda expectativa é literal ou computada apenas a partir de strings de fixture.

## Agregações de integração

| Grupo | Validações observáveis | Requisitos |
| --- | --- | --- |
| I1 índice e paths | Schema real, índice vazio, duplicate/traversal/percent encoding/URL absoluta/backslash/extensão, limites e validação antes de documentos | KNW-03/04 |
| I2 transporte | Status, redirects, body aberto, bytes declarados/stream, timeout por leitura, cancelamento externo sem regressão do fetch antigo | KNW-05/06/35 |
| I3 snapshot/hash | UTF-8 fatal, CRLF normalizado, frontmatter/LF final preservados, ordem do índice, hidden no hash, mismatch sem publicação | KNW-07/10 |
| I4 cache/concurrency | Zero fetch no startup; uma carga para clientes simultâneos; TTL positivo/zero; expiração; renovação após falha; snapshots sem mistura | KNW-08/09/10/11/35 |
| I5 limites de carga | Máximo quatro requests simultâneas; prazo total; orçamento somado; falha cancela irmãs e não publica; próxima tentativa recupera | KNW-06/35 |
| I6 HTTP MCP real | Duas sessões stateless, sete tools e prompts, skills funcionam com knowledge inválido, health sem upstream, Origin inalterado | KNW-01/02/12/22/23/25/28/29 |
| I7 smoke | Fixture e sete calls; sete prompts preenchidos; conjuntos incompletos/extras, envelope divergente e versões inconsistentes falham | KNW-31 |
| I8 exportações | Quatro adaptadores + portable; sete mapeamentos literais; schemas/args; geração idempotente; check detecta drift sem escrever; path fora da saída não é tocado | KNW-27/36/37/38 |

Não usar rede pública nos dois arquivos. Relógio e prazos devem ser controláveis em testes para evitar esperar 30 segundos ou testes flaky. O default de produção permanece exatamente 30000 ms. Asserções de tempo toleram agendamento, mas comprovam abort da conexão e ausência de publicação.

Para bytes agregados, não depender só de headers: origem envia chunked sem content-length. Teste soma dos chunks ultrapassando o limite global com cada documento abaixo do limite individual. Para concorrência, servidor fixture registra pico de requests em andamento.

Para race de versões, bloquear carga B, manter uma request com referência A e comprovar que cada resposta possui corpo/hash/versão de seu próprio snapshot. Quando expectedContentVersion=A e o cache válido é B, falhar antes de compor resultados. Nenhuma comparação entre catalogVersion e contentVersion.

## Gates operacionais e UAT

1. Rodar lint, format:check, typecheck, npm test, build e commands:check; registrar contagens reais.
2. Executar `npm run docker:rebuild`, que já publica em loopback 3100 e chama smoke. Caso o utilitário atual não passe opções necessárias à nova verificação, ajustar apenas essa integração.
3. Smoke chama as quatro tools antigas e as três novas, lista sete prompts e obtém cada um com parâmetros de fixture/live. Knowledge usa expectedContentVersion para encadear leitura/contexto. Não fixar o SHA do portal em teste live.
4. OpenCode e Codex: verificar conexão real com endpoint local; registrar chamadas `search_knowledge`, `get_knowledge_document` e `get_knowledge_context`, além de acionamento por atalho de list_skills/search_knowledge. Testar sem usar webfetch ou checkout para responder no lugar do MCP.
5. Claude Code e Antigravity: executar o mesmo roteiro quando instalados/autenticados. Se indisponíveis, registrar estado de runtime não verificado e o motivo, sem fabricar PASS nem exigir criação de conta para encerrar o core. Cobertura de exportações continua obrigatória.
6. Confirmar arquivo de configuração efetivo no OpenCode; não presumir configuração global. Instalar wrappers apenas no escopo explicitamente escolhido para o teste. Preferir diretório temporário de consumidor; não escrever no portal, home ou credenciais sem autorização aplicável.

Matriz final: por cliente, registrar `adapter generated`, `structural tests`, `discovery`, `real tool call`, versão e evidência. Ausência do cliente é diferente de falha observada; falha observada num cliente disponível exige correção.

## Verificação independente futura

Depois da última tarefa e dos commits locais, verificador distinto do autor rederiva a cobertura e escreve validation.md com evidência file:line, comandos e diff range. Rodar sensor em **cópias temporárias**, preservando a branch/local de implementação solicitado pelo usuário.

Mutações mínimas propostas, escolhidas por risco: ignorar hash agregado; remover filtro hidden; exceder orçamento Unicode; registrar prompt com tool alvo errada; manter snapshot expirado após falha. Cada mutação precisa ser morta por teste comportamental, não somente erro de compilação. Descartar somente o scratch verificado e comparar git status antes/depois; não usar git stash.

Validadores estruturais SDD não provam funcionamento. Não criar validation.md nesta etapa de planejamento.
