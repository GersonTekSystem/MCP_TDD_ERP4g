# MCP TDD ERP4g

Servidor MCP em TypeScript para consultar remotamente as skills do DOCS TDD ERP.

**Estado atual:** especificação SDD preparada; serviço e Dockerfile serão implementados pelas tarefas abaixo. Este README ainda não é um guia de execução.

## Documentos

- [Constituição](CONSTITUTION.md): princípios e definição de pronto.
- [Estado e decisões](.specs/STATE.md): contexto para retomar o trabalho.
- [Contexto do MVP](.specs/features/skills-mcp-mvp/context.md): decisões do usuário e premissas.
- [Requisitos](.specs/features/skills-mcp-mvp/spec.md): escopo e critérios EARS.
- [Desenho](.specs/features/skills-mcp-mvp/design.md): arquitetura, contratos, configuração e Docker.
- [Tarefas](.specs/features/skills-mcp-mvp/tasks.md): sequência, gates e commits.
- [Plano de testes](.specs/features/skills-mcp-mvp/test-plan.md): cenários e conexão ao container.
- [Pesquisa](.specs/features/skills-mcp-mvp/research.md): evidências e referências.
- [Revisão documental](.specs/features/skills-mcp-mvp/spec-review.md): checks desta etapa.

O MVP prevê list_skills, get_skill, get_skill_file e get_project_context em /mcp. O serviço fornece conteúdo ao agente; a instalação nativa de skills no computador depende de uma integração local futura.

A origem inicial será https://tdd-erp.teksystem.com.br. Documentação e MCP podem operar em domínios distintos. A entrega inicial será execução local em Docker, sem pipeline nem deploy.

