# Pesquisa e evidências

Data da consulta: 2026-11-25. Leituras somente; nenhuma alteração no portal.

## Ambiente

O diretório MCP_TDD_ERP4g existe e contém apenas .git. Branch inicial main, sem commits; nenhuma instrução AGENTS.md ancestral foi encontrada no caminho do novo repositório. Não há dependências, testes ou pipeline a preservar.

O repositório DOCS TDD ERP é uma fonte externa de contrato. Suas regras específicas de navegação, publicação VitePress e branch não são regras deste serviço.

## Catálogo publicado

GET https://tdd-erp.teksystem.com.br/skills/index.json respondeu HTTP 200 e seis entradas:
consultar-docs-tdd, contribuir-docs-tdd, criar-caso-tdd, diagnosticar-execucao-tdd, extrair-json-tdd e reaproveitar-units-tdd.

O manifesto contém agents.markdown/sha256 e skills com name, description, markdown, download, markdownSha256, zipSha256 e files[path,url,sha256,size].
Exemplo observado: consultar-docs-tdd/SKILL.md, 1361 bytes, hash 0e6cb8bfb33675852895712029ebea508f2bb75f424fa59e1b6d0fc11693024c.

O índice /knowledge/index.json informou contentVersion c0441bcf1ffca7808b000a28135ffe2e73f6b736514f2c27ba941b6c2070ddec. Esse valor pertence à documentação, não à versão do catálogo de skills. A tag visual do portal não foi consultada.

Esses dados são evidência pontual, não fixture estável nem expectativa fixa de contagem. O catálogo é mutável; os testes usarão dados sintéticos.

## SDK e documentação

Context7 foi consultado após resolve-library-id: /modelcontextprotocol/typescript-sdk.
Consultas: servidor HTTP stateless com resultados estruturados; cliente HTTP para conectar, listar, chamar, inspecionar erro e fechar.

Fontes primárias:
- [SDK TypeScript oficial](https://github.com/modelcontextprotocol/typescript-sdk).
- [Exemplos HTTP stateless](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/packages/server/src/server/streamableHttp.examples.ts).
- [Integração Express](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/packages/middleware/express/README.md).
- [Testes com cliente](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/testing.md).
- [Conexão de cliente](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/clients/connect.md).
- [Contrato MCP de ferramentas](https://modelcontextprotocol.io/specification/2025-11-25/server/tools).
- [Build Docker multi-stage](https://docs.docker.com/build/building/multi-stage/).

Consulta direta aos metadados npm, sem instalação:
- server 2.4.0: Node >=20; depende de core 2.4.0 e Zod ^4.2.0.
- node 2.1.2: peer server ^2.4.0.
- express 2.0.2: peer server ^2.3.0 e Express ^4.18.0 ou ^5.0.0.
- client 2.4.0: Node >=20.
- Monólito sdk continua publicado em 1.32.2; não misturar sua API com v2.

Links dos registros: [server](https://registry.npmjs.org/@modelcontextprotocol/server/2.4.0), [node](https://registry.npmjs.org/@modelcontextprotocol/node/2.1.2), [express](https://registry.npmjs.org/@modelcontextprotocol/express/2.0.2), [client](https://registry.npmjs.org/@modelcontextprotocol/client/2.4.0).

## Decisões de engenharia e limites da pesquisa

Defaults de TTL, limites, tipo de teste, tratamento de binários e escopo local são decisões propostas neste projeto, não exigências do SDK. Disponibilidade e peer ranges foram verificados; instalação e teste de interoperabilidade serão realizados em T1/T8. Não houve execução de servidor, build de imagem ou teste de cliente nesta etapa.

