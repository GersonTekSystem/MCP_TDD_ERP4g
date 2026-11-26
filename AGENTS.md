# Trabalho neste repositório

Leia CONSTITUTION.md e .specs/STATE.md antes de alterar o projeto. A feature inicial está em .specs/features/skills-mcp-mvp/. O deploy no servidor interno está em .specs/features/deploy-servidor-interno/.

Use tlc-spec-driven para implementação e verificação. Leia spec.md, design.md, tasks.md e test-plan.md da feature. Resolva documentação de SDKs e bibliotecas no Context7 antes de usar APIs; valide a versão instalada.

As convenções de navegação e branch do portal DOCS TDD ERP pertencem a outro repositório e não se aplicam aqui. Não gerar .gitlab-ci.yml, alterar o portal nem instalar skills no host. O deploy acontece somente pelo Jenkinsfile no servidor interno (AD-002); não publicar o MCP por outro meio.

Testes devem comprovar resultados da spec com fixtures controladas e cliente MCP real. Atualize tarefa e rastreabilidade antes do commit atômico. Não marque a feature concluída apenas por health HTTP, compilação ou validação dos Markdown.

Crie validation.md apenas quando a verificação independente de implementação realmente ocorrer. Não fabricar relatórios PASS nem lições sem ocorrência observada.
