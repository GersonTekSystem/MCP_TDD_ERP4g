# Plano de testes e aceitação

Status: implementado. Gates de runtime, Docker e smoke live executados; verificação independente pendente.
Base confirmada pelo usuário: unitários, integração HTTP controlada e smoke MCP real ao container.

## Estratégia

Testes não copiam os algoritmos do servidor para calcular expectativas. Definir valores esperados explícitos em fixtures pequenas. Hash esperado é gerado a partir dos bytes de fixture, com vetor SHA-256 conhecido adicional. Validar texto integral, campos, tipos, erros e contagem de acessos à origem.

Usar node:test e assert/strict em apenas dois arquivos: `tests/mcp-tools.test.ts` para as quatro Tools e `tests/core.integration.test.ts` para o Core. Relógio injetável para TTL; servidor HTTP real em porta efêmera para comportamento de rede. Cliente MCP oficial faz dispatch em memória em T7 e Streamable HTTP real em T8. Cada teste fecha server, cliente, timer e processo em finally/teardown.

## Fixture canônica

Catálogo sintético com skills alfa, beta e gama, nessa ordem esperada após ordenação, ainda que a origem envie gama/alfa/beta. Descrições: alfa = Consulta de documentos; beta = Criação de casos; gama = Diagnóstico de execução.

Cada skill tem SKILL.md. alfa possui references/exemplo.json e assets/amostra.bin. AGENTS.md contém texto curto conhecido. Conteúdo Markdown inclui acentos e CRLF para detectar normalização indevida.

Expectativas concretas:
- query ausente → nomes alfa, beta, gama e total=3.
- query CASOS → beta e total=1.
- query criacao sem acentos não corresponde a Criação; query criação corresponde a beta.
- limit=1, offset=1 → beta, total=3, nextOffset=2.
- limit=2, offset=2 → gama, nextOffset=null.
- offset=3 → lista vazia, total=3, nextOffset=null.
- query apenas espaços → comportamento de query ausente.
- catálogo sem skills → lista vazia; lookup alfa → SKILL_NOT_FOUND.
- path references/exemplo.json → texto exato; assets/amostra.bin → metadados verificados sem base64.
- unknown.txt → FILE_NOT_FOUND; nenhum fetch de arquivo desconhecido.
- bytes vazios com SHA-256 e size=0 corretos → sucesso.

Não baixar fixtures automaticamente do portal. Elas são artefatos controlados do próprio teste.

## Cobertura por requisito

| Requirement | Resultado a comprovar | Tarefa |
| --- | --- | --- |
| MCP-01 | Build limpo; erro de tipo e lint deliberados devem reprovar seus gates. | T1 |
| MCP-02 | Defaults válidos; cada limite inferior/superior; URL, porta, TTL e timeout inválidos. | T2 |
| MCP-03 | Comparar conjunto de nomes e campos obrigatórios dos schemas; repetir sem acesso ao catálogo. | T7 |
| MCP-04 | Fixture com três skills: filtro por nome/descrição, caixa, acentos, branco, ausência, offset e página vazia. | T6 |
| MCP-05 | Texto com CRLF e acentos idêntico à fixture; manifesto completo; nenhum arquivo de apoio ou ZIP baixado antecipadamente. | T6 |
| MCP-06 | Exemplo JSON, referência aninhada, binário e inexistência de leitura dos outros arquivos. | T6 |
| MCP-07 | Texto e hash corretos; ausência de consulta ao índice knowledge. | T6 |
| MCP-08 | Nomes e caminhos inexistentes; contador de requisições comprova ausência de fetch do conteúdo. | T6 |
| MCP-09 | Nome inválido, path proibido, propriedades extras, limite/offset incorretos e query acima de 200 caracteres. | T7 |
| MCP-10 | Campos ausentes, hashes inválidos, nomes duplicados, paths duplicados, size negativo e divergência dos metadados do SKILL.md. | T3 |
| MCP-11 | SHA-256 dos bytes do índice e timestamp da carga; mesma proveniência em todas as quatro ferramentas. | T5, T6 |
| MCP-12 | Alterar um byte de SKILL.md, apoio e AGENTS.md; nenhum texto adulterado no resultado. | T5 |
| MCP-13 | Mesmo hash declarado para bytes reais, mas size incorreto; testar zero byte válido. | T5 |
| MCP-14 | UTF-8 inválido e válido com acentos; binário não passa pelo decodificador textual. | T6 |
| MCP-15 | URL externa, //host, traversal literal/codificado, barra invertida, query, fragmento e credenciais. | T3 |
| MCP-16 | 302 para servidor de captura; confirmar zero requisições ao destino. | T4 |
| MCP-17 | Cabeçalhos atrasados e corpo que começa mas não termina; timer/abort sem handles pendentes. | T4 |
| MCP-18 | Exatamente o limite e limite + 1, com Content-Length e em transferência sem tamanho anunciado. | T4 |
| MCP-19 | 404, 429, 500, conexão recusada, erro inesperado; conferir envelope e ausência de vazamento. | T4, T7 |
| MCP-20 | Relógio controlado: idade TTL - 1 ms reutiliza; TTL exato atualiza; TTL zero desabilita retenção após conclusão. | T5 |
| MCP-21 | Vinte chamadas simultâneas resultam em uma consulta; carga falha é liberada para nova tentativa posterior. | T5 |
| MCP-22 | Expirar snapshot bom, origem falhar, corrigir origem e comprovar recuperação na próxima chamada. | T5 |
| MCP-23 | Trocar catálogo durante leitura; nenhum resultado combina hash de uma versão com caminho de outra. | T5 |
| MCP-24 | Concorrência entre versão antiga e nova; falha antiga não remove a nova; sem retry automático na chamada que falhou. | T5 |
| MCP-25 | Ferramentas só retornam dados; revisão de dependências e fluxo confirma ausência de execução/instalação. | T6 |
| MCP-26 | Dois clientes independentes; chamadas concorrentes; nenhum Mcp-Session-Id emitido; fechamento libera recursos. | T8 |
| MCP-27 | Validar outputSchema, structuredContent, content textual equivalente e isError em falha de domínio. | T7 |
| MCP-28 | Origem indisponível; health continua 200; contador de fetch permanece zero. | T8 |
| MCP-29 | Origin ausente aceito; permitido aceito; externo e null rejeitados; sem wildcard CORS. | T8 |
| MCP-30 | Processo real com chamada em andamento; shutdown observado sem processo ou socket remanescente. | T8 |
| MCP-31 | Sucesso e erro; capturar logs e buscar ausência dos textos de fixture, query e stack. | T7 |
| MCP-32 | Build multi-stage; inspect e processo real; produção sem devDependencies; health e tools/list no container. | T9 |
| MCP-33 | Conferir comando e docker inspect HostIp; container escuta 0.0.0.0 internamente. | T11 |
| MCP-34 | Executar com egress externo bloqueado; HTTP loopback permitido; todo caso e erro da spec coberto. | T1, T4, T5, T6, T7, T8 |
| MCP-35 | Fixture determinística com arquivo de apoio; modo live adicional; ferramenta ausente e hash inválido geram saída não zero. | T10 |
| MCP-36 | Executar roteiro em checkout limpo; endpoint correto; diferenciar health de prova de conexão MCP. | T11 |

## Fronteiras adicionais dos contratos

- Configuração: exatamente 1 e 65535 para porta; 0 e 3600 para TTL; 100 e 60000 ms para timeout. Um abaixo/acima é inválido quando aplicável; vazio, decimal fracionário e notação não decimal são inválidos.
- Listagem: query de 200 e 201 caracteres; limit 1/100/0/101; offset negativo/fracionário; propriedades desconhecidas.
- Catálogo: 0/1000/1001 skills; 1/100/101 arquivos; nome de 128/129 caracteres; descrição vazia e acima de 2000.
- Paths: 240/241 caracteres; %2e%2e, %252e, //host, ../, backslash, segmento vazio, query, fragmento e URL com credenciais.
- HTTP: índice exatamente 1048576 e 1048577 bytes; arquivo exatamente 2097152 e 2097153; sem Content-Length; corpo em chunks; status 204 inválido.
- Protocolo: request com 65536/65537 bytes; erro JSON-RPC para chamada inválida não deve buscar origem; erro de domínio resolve como isError=true.
- Saídas: validar cada resultado pelo outputSchema registrado; content[0].text parseado equivale a structuredContent.
- ZIP: URL e hash aparecem como declarados com verified=false; contador demonstra que não houve download.
- Concorrência: 20 chamadas compartilham índice; duas leituras com versões distintas nunca misturam proveniência; conexão de um cliente fechada não derruba outro.
- Logs: fixture contém um marcador privado; ele nunca aparece nos logs nem em mensagens de falha.

## Smoke ao container

T9 prova que a imagem inicia e fala MCP; T10 fornece um comando reutilizável para completar a prova das quatro tools.

Modo fixture:
1. Construir imagem pelo Dockerfile.
2. Iniciar origem controlada em rede acessível ao container. Não usar localhost do container para acessar o host. Preferir rede Docker dedicada com alias de fixture; documentar alternativa Docker Desktop.
3. Iniciar MCP com CATALOG_BASE_URL da fixture, CATALOG_ALLOW_HTTP=true e porta do host em 127.0.0.1.
4. Cliente oficial conecta ao /mcp, verifica conjunto exato das quatro tools e seus schemas.
5. Chamar list_skills, get_skill(alfa), get_skill_file(alfa, references/exemplo.json) e get_project_context; comparar valores fixos.
6. Testar uma chamada inválida e uma falha de integridade controlada; ambas devem ser detectadas corretamente.
7. Fechar cliente, parar containers e remover somente os recursos de teste criados, identificados pelo próprio harness.

Modo live, adicional e separado de npm test:
- Conectar ao container configurado para o portal.
- Obter uma skill da listagem, seu SKILL.md, um arquivo declarado e AGENTS.md.
- Validar schema e recomputar hashes do texto quando retornado; no binário validar metadados.
- Registrar horário, versão da imagem, catalogVersion e URLs consultadas.
- Não fixar quantidade de skills ou hashes observados na pesquisa.
- Mudança do portal e indisponibilidade são resultados da integração live; não modificar fixtures para escondê-las.

Critério de saída do CLI: 0 apenas com todas as chamadas e asserções aprovadas. Falha de conexão, tool ausente, schema incorreto, isError inesperado ou conteúdo divergente resultam em código não zero. Cliente fecha mesmo em falha.

## Verificação independente

O relatório validation.md só será criado depois da implementação. Ele deve conter PASS/FAIL, evidência por requisito (arquivo:linha e teste/comando), intervalo de commits, limitações e resultado do sensor.

Mutações sugeridas em cópia temporária isolada:
- Remover conferência de hash: teste MCP-12 deve falhar.
- Aceitar redirect: MCP-16 deve falhar e detectar acesso ao destino.
- Reutilizar cache expirado: MCP-20/MCP-22 devem falhar.
- Trocar offset/ordem da listagem: MCP-04 deve falhar.
- Retornar isError=false em falha: MCP-27 deve falhar.

Uma mutação sobrevivente vira lacuna e tarefa de correção. Confirmar que git status do checkout real permanece igual ao baseline anterior ao sensor. Não declarar PASS com teste Docker não executado.
