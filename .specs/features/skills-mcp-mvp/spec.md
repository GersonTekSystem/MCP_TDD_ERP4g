# Skills MCP MVP Specification

Data: 2026-11-25. Escopo: Large, com desenho e tarefas explícitos.
Status: implementação concluída; verificação independente de MCP-37 e MCP-38 pendente.
Documento normativo junto de design.md e CONSTITUTION.md.

## Problem Statement

As skills do TDD ERP já são publicadas em HTTP, mas o agente precisa conhecer seus endereços e carregar arquivos manualmente. Um servidor MCP permite descobrir e obter essas instruções usando ferramentas padronizadas, mantendo autoria e publicação no portal existente.

## Goals

- [x] Descobrir e ler skills, referências e contexto por quatro ferramentas MCP.
- [x] Rastrear a origem e verificar a integridade dos arquivos entregues.
- [x] Executar em Docker e provar a conexão com um cliente MCP real.
- [x] Atualizar o catálogo após o TTL sem reconstruir a imagem.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Instalar ou atualizar skills no computador | Exige componente local, outro produto |
| Executar scripts das skills | MVP fornece conteúdo; não é executor |
| Editar portal, skills ou catálogo gerado | Fonte pertence ao repositório documental |
| Deploy, registry e .gitlab-ci.yml | Exclusão explícita; Runner ainda não configurado |
| OAuth, SSO, RBAC, multiusuário e quotas | Primeira execução local sem publicação remota |
| Banco, Redis, embeddings e busca semântica | Catálogo pequeno e cache descartável |
| Múltiplas origens, resources, prompts, stdio e notificações | Quatro tools em HTTP atendem o MVP |
| Garantir descoberta automática como skill nativa | Comportamento depende do cliente |
| Servir ZIP ou download de binários através do MCP | Entrega URL e hash; downloads permanecem no portal |
| Consultar /knowledge ou aplicar AGENTS.md automaticamente | Contexto é dado retornado por ferramenta explícita |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| A1 — Hospedagem inicial | Local, sem autenticação; bind externo do Docker em 127.0.0.1 | Usuário excluiu deploy; evita inventar identidade/SSO nesta etapa | Premissa |
| A2 — Conteúdo | Consulta remota; instalação e execução fora do MVP | Mantém a fronteira entre servidor remoto e filesystem do cliente | Base da proposta anterior |
| A3 — Cache | Índice por 300 s; falha após expiração retorna erro | Comportamento simples e sem apresentar conteúdo antigo como atual | Premissa |
| A4 — Testes | Unitários Node, integração HTTP e smoke ao container | Repo vazio; verificar contrato e conexão sem exigir IDE específica | Confirmado pelo usuário em 2026-11-25 |
| A5 — Transporte | Streamable HTTP stateless, quatro tools | Adequado ao serviço de leitura e container independente | Escolha técnica |
| A6 — Binários | Retornar metadados/URL/hash; somente texto é entregue inline | Preserva arquivos de apoio sem inflar contexto com base64 | Premissa |
| A7 — Falha de integridade | Falhar a chamada; invalidar snapshot afetado; próxima chamada recarrega | Evita misturar versões durante publicação não atômica | Escolha técnica |
| A8 — Desenvolvimento | Node 24, SDK v2, npm e TypeScript strict | Reutiliza o ecossistema do projeto de origem | TypeScript confirmado; detalhes técnicos |
| A9 — Limites | 1000 skills, 100 arquivos/skill, índice 1 MiB, arquivo 2 MiB | Limites locais suficientes ao catálogo observado e verificáveis | Premissa ajustável por nova revisão |
| A10 — Etapa atual | Implementar e verificar o MVP especificado | Pedido atual do usuário: entregar versão inicialmente testável | Solicitado |

**Open questions:** none — todas as escolhas sem resposta individual estão registradas como premissas, sem afirmar aprovação do usuário.

## User Stories

### P1: Preparar um serviço executável

**User Story:** Como mantenedor, quero configurar e compilar o serviço com erros previsíveis antes de abrir a porta.

**Why P1:** necessário para o MVP utilizável e verificável.

**Acceptance Criteria:**
1. WHEN o desenvolvedor executar os comandos de qualidade definidos em tasks.md THEN o projeto SHALL concluir lint, typecheck, testes e build com código zero usando Node.js 24 e TypeScript strict. (MCP-01)
2. IF uma variável reconhecida tiver valor fora do contrato de configuração THEN o processo SHALL encerrar com código 1 antes de abrir a porta, identificando somente o nome da variável inválida. (MCP-02)

**Independent Test:** Validar configuração e build sem catálogo ou Docker.

### P1: Consumir skills pelo agente

**User Story:** Como usuário de um agente, quero descobrir uma skill e ler sua instrução e arquivos de apoio sob demanda.

**Why P1:** necessário para o MVP utilizável e verificável.

**Acceptance Criteria:**
1. WHEN o cliente chamar tools/list THEN o servidor SHALL retornar exatamente list_skills, get_skill, get_skill_file e get_project_context com descrições e schemas de entrada. (MCP-03)
2. WHEN list_skills receber argumentos válidos THEN o servidor SHALL retornar a página filtrada e ordenada conforme o contrato de listagem de design.md. (MCP-04)
3. WHEN get_skill receber um nome existente THEN o servidor SHALL retornar o SKILL.md integral validado e os metadados de apoio e download declarados para aquela skill. (MCP-05)
4. WHEN get_skill_file receber nome e path declarados THEN o servidor SHALL retornar somente o arquivo solicitado conforme o contrato textual ou binário de design.md. (MCP-06)
5. WHEN get_project_context for chamado THEN o servidor SHALL retornar o AGENTS.md apontado por agents.markdown após conferir agents.sha256. (MCP-07)
6. IF a skill ou o arquivo solicitado não existir no snapshot válido THEN o servidor SHALL retornar respectivamente SKILL_NOT_FOUND ou FILE_NOT_FOUND sem requisitar o conteúdo inexistente. (MCP-08)
7. IF os argumentos violarem o schema da ferramenta THEN o servidor SHALL devolver erro de validação MCP sem consultar a origem. (MCP-09)
8. The servidor SHALL limitar suas operações de catálogo a leituras HTTP, sem instalar skills, executar scripts recebidos ou gravar arquivos do catálogo em disco. (MCP-25)

**Independent Test:** Invocar as quatro operações contra uma fixture; verificar respostas exatas.

### P1: Confiar no conteúdo retornado

**User Story:** Como usuário, quero identificar a fonte e receber somente conteúdo compatível com o catálogo consultado.

**Why P1:** necessário para o MVP utilizável e verificável.

**Acceptance Criteria:**
1. IF o índice violar o contrato de catálogo de design.md THEN o serviço SHALL rejeitar o snapshot inteiro com CATALOG_INVALID. (MCP-10)
2. WHEN uma ferramenta retornar sucesso THEN o resultado SHALL incluir sourceUrl, catalogVersion e catalogFetchedAt referentes ao snapshot utilizado. (MCP-11)
3. IF o SHA-256 dos bytes recebidos diferir do hash declarado THEN o serviço SHALL retornar INTEGRITY_MISMATCH sem entregar conteúdo. (MCP-12)
4. IF um arquivo com size declarado tiver comprimento recebido diferente THEN o serviço SHALL retornar INTEGRITY_MISMATCH sem entregar conteúdo. (MCP-13)
5. IF um arquivo de extensão textual admitida contiver UTF-8 inválido THEN o serviço SHALL retornar CONTENT_ENCODING_INVALID sem substituir bytes silenciosamente. (MCP-14)
6. IF um caminho ou URL do catálogo escapar da origem e dos prefixos permitidos em design.md THEN o serviço SHALL rejeitar o índice com CATALOG_INVALID antes de requisitar esse destino. (MCP-15)
7. IF a origem responder com redirecionamento HTTP THEN o cliente de origem SHALL retornar UPSTREAM_REDIRECT sem seguir o Location. (MCP-16)
8. IF a leitura HTTP exceder UPSTREAM_TIMEOUT_MS desde o início até o fim do corpo THEN o cliente de origem SHALL abortar a leitura e retornar UPSTREAM_TIMEOUT. (MCP-17)
9. IF o corpo recebido ultrapassar 1 MiB para índice ou 2 MiB para arquivo THEN o cliente de origem SHALL interromper a leitura com UPSTREAM_TOO_LARGE. (MCP-18)
10. IF a consulta de origem falhar por rede ou status HTTP não exitoso THEN o serviço SHALL retornar o código estável definido na tabela de erros de design.md sem incluir corpo remoto ou stack. (MCP-19)

**Independent Test:** Servidor HTTP controlado fornece corpos válidos, adulterados, grandes e falhos.

### P1: Acompanhar atualizações do portal

**User Story:** Como mantenedor, quero renovar o catálogo sem reconstruir a imagem e sem combinar versões.

**Why P1:** necessário para o MVP utilizável e verificável.

**Acceptance Criteria:**
1. WHILE a idade do snapshot for menor que CATALOG_CACHE_TTL_SECONDS o repositório SHALL reutilizar o snapshot sem nova consulta ao índice. (MCP-20)
2. WHEN houver chamadas concorrentes sem snapshot válido THEN o repositório SHALL compartilhar uma única carga de índice entre essas chamadas. (MCP-21)
3. IF a renovação do índice expirado falhar THEN o repositório SHALL devolver o erro da renovação sem servir o snapshot expirado. (MCP-22)
4. WHEN uma chamada capturar um snapshot THEN o serviço SHALL usar os caminhos e hashes desse snapshot até concluir aquela chamada. (MCP-23)
5. IF ocorrer INTEGRITY_MISMATCH THEN o repositório SHALL invalidar o snapshot correspondente para recarregá-lo na próxima chamada, preservando eventual snapshot mais novo. (MCP-24)

**Independent Test:** Relógio e origem controlados demonstram TTL, concorrência e recuperação.

### P1: Conectar um cliente MCP

**User Story:** Como integrador, quero descobrir e chamar ferramentas via HTTP com erros MCP utilizáveis.

**Why P1:** necessário para o MVP utilizável e verificável.

**Acceptance Criteria:**
1. WHEN um cliente oficial compatível acessar /mcp THEN o servidor SHALL atender listagem e chamadas por Streamable HTTP sem exigir estado de sessão entre requisições. (MCP-26)
2. WHEN uma ferramenta concluir uma operação THEN o adaptador SHALL serializar sucesso ou erro conforme os envelopes MCP definidos em design.md. (MCP-27)
3. WHEN GET /health for recebido com o processo ativo THEN o servidor SHALL responder HTTP 200 com status ok e versão do serviço sem consultar o portal. (MCP-28)
4. IF uma requisição contiver Origin fora de ALLOWED_ORIGINS THEN o servidor SHALL responder HTTP 403 antes de invocar ferramentas. (MCP-29)
5. WHEN o processo receber SIGTERM ou SIGINT THEN o servidor SHALL encerrar a aceitação de conexões e finalizar em até 10 segundos. (MCP-30)
6. WHEN uma chamada de ferramenta terminar THEN o servidor SHALL registrar uma linha JSON com timestamp, level, tool, durationMs e outcome sem conteúdo remoto ou argumentos completos. (MCP-31)

**Independent Test:** Cliente oficial conecta, lista, chama e fecha conexão em processo real.

### P1: Rodar e verificar em Docker

**User Story:** Como desenvolvedor, quero construir e iniciar a imagem localmente e testar sua conexão.

**Why P1:** necessário para o MVP utilizável e verificável.

**Acceptance Criteria:**
1. WHEN a imagem construída pelo Dockerfile for iniciada THEN o container SHALL executar o serviço compilado como usuário não root sem exigir Node instalado no host ou montagem do checkout. (MCP-32)
2. WHEN o operador seguir o comando de execução documentado THEN a porta do container SHALL ser publicada somente em 127.0.0.1 no host. (MCP-33)
3. WHEN a suíte automatizada padrão executar THEN seus testes SHALL usar fixtures controladas sem depender da disponibilidade do portal público. (MCP-34)
4. WHEN o smoke test receber a URL de um container ativo THEN ele SHALL conectar pelo cliente oficial, verificar as quatro ferramentas, executar as quatro e encerrar com código 0 apenas se todas as asserções passarem. (MCP-35)
5. WHEN o desenvolvedor consultar o README de operação THEN ele SHALL encontrar comandos reproduzíveis de build, execução, conexão, testes e diagnóstico com a limitação de instalação local explícita. (MCP-36)
6. WHEN o desenvolvedor executar `npm run docker:rebuild` THEN o projeto SHALL construir a imagem, substituir somente o container `mcp-tdd-erp4g`, publicar `127.0.0.1:3100:3000`, aguardar o health check e executar o smoke live. (MCP-37)
7. WHEN o container `mcp-tdd-erp4g` existente estiver parado THEN `npm run docker:start` SHALL iniciá-lo sem criar outro container ou interpretar seu ID como imagem. (MCP-38)

**Independent Test:** Build e smoke real ao container, incluindo falha deliberada e teardown.

## Edge Cases

Os cenários obrigatórios e resultados esperados estão em test-plan.md e na tabela de erros de design.md. Catálogo vazio é válido; lookup em catálogo vazio retorna SKILL_NOT_FOUND. Arquivo vazio é válido se size e hash corresponderem. Índice parcialmente inválido é rejeitado integralmente. Falha de integridade não produz resposta parcial. ZIP não é baixado nem declarado verificado pelo servidor.

## Implicit Requirements Sweep

| Dimensão | Resolução |
| --- | --- |
| Entradas e limites | MCP-02, MCP-09, MCP-10, MCP-15, MCP-18; contratos em design.md |
| Falha e falha parcial | MCP-12 a MCP-19, MCP-22, MCP-24; erro sem conteúdo parcial |
| Retry e idempotência | Leituras sem efeito de escrita; nenhum retry automático; nova chamada pode recarregar |
| Autenticação e rate limits | Sem autenticação ou quotas no MVP local; loopback, Origin e limites de corpo; publicação externa fora do escopo |
| Concorrência e ordenação | MCP-21 e MCP-23; single-flight do índice e ordenação fixa de nomes |
| Ciclo de vida e expiração | MCP-20, MCP-22, MCP-24; cache só do índice, descartado no restart |
| Observabilidade | MCP-28 e MCP-31; saúde do processo distinta de disponibilidade do portal |
| Dependência externa | MCP-16 a MCP-19; fetch limitado, sem redirecionamento, sem stale fallback |
| Transição de estado | Empty → Loading → Fresh → Expired; falha volta a não utilizável; design detalha transições |
| Pagamentos e persistência de negócio | N/A porque não há cobranças, entidades mutáveis ou armazenamento persistente |

## Requirement Traceability

| Requirement ID | Story | Tasks | Phase | Status |
| --- | --- | --- | --- | --- |
| MCP-01 | Base | T1 | Verify | Verified |
| MCP-02 | Base | T2 | Verify | Verified |
| MCP-03 | Consulta | T7 | Verify | Verified |
| MCP-04 | Consulta | T6 | Verify | Verified |
| MCP-05 | Consulta | T6 | Verify | Verified |
| MCP-06 | Consulta | T6 | Verify | Verified |
| MCP-07 | Consulta | T6 | Verify | Verified |
| MCP-08 | Consulta | T6 | Verify | Verified |
| MCP-09 | Consulta | T7 | Verify | Verified |
| MCP-10 | Origem | T3 | Verify | Verified |
| MCP-11 | Origem | T5, T6 | Verify | Verified |
| MCP-12 | Origem | T5 | Verify | Verified |
| MCP-13 | Origem | T5 | Verify | Verified |
| MCP-14 | Origem | T6 | Verify | Verified |
| MCP-15 | Origem | T3 | Verify | Verified |
| MCP-16 | Origem | T4 | Verify | Verified |
| MCP-17 | Origem | T4 | Verify | Verified |
| MCP-18 | Origem | T4 | Verify | Verified |
| MCP-19 | Origem | T4, T7 | Verify | Verified |
| MCP-20 | Cache | T5 | Verify | Verified |
| MCP-21 | Cache | T5 | Verify | Verified |
| MCP-22 | Cache | T5 | Verify | Verified |
| MCP-23 | Cache | T5 | Verify | Verified |
| MCP-24 | Cache | T5 | Verify | Verified |
| MCP-25 | Consulta | T6 | Verify | Verified |
| MCP-26 | Transporte | T8 | Verify | Verified |
| MCP-27 | Transporte | T7 | Verify | Verified |
| MCP-28 | Transporte | T8 | Verify | Verified |
| MCP-29 | Transporte | T8 | Verify | Verified |
| MCP-30 | Transporte | T8 | Verify | Verified |
| MCP-31 | Transporte | T7 | Verify | Verified |
| MCP-32 | Entrega | T9 | Verify | Verified |
| MCP-33 | Entrega | T11 | Verify | Verified |
| MCP-34 | Entrega | T1, T4, T5, T6, T7, T8 | Verify | Verified |
| MCP-35 | Entrega | T10 | Verify | Verified |
| MCP-36 | Entrega | T11 | Verify | Verified |
| MCP-37 | Entrega | T12 | Execute | Implemented |
| MCP-38 | Entrega | T12 | Execute | Implemented |

**Coverage:** 38 requisitos, 38 mapeados; zero sem tarefa. Implementados: 38. Verificados independentemente: 36.

## Success Criteria

- [x] Todos os requisitos têm testes ou evidência de inspeção apropriada no plano.
- [x] Quatro ferramentas funcionam com respostas válidas e erros controlados.
- [x] Gates de tarefas passam e não há testes removidos ou ignorados para obter sucesso.
- [x] Build Docker, health e smoke MCP real executados.
- [ ] Verificador independente produz validation.md com PASS para os 38 requisitos.
