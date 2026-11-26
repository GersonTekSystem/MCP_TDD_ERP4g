# Constituição do MCP TDD ERP4g

Versão documental: 1.1.0. Data: 2026-11-26. Escopo: este repositório.
Status: MVP implementado e verificado independentemente. A versão 1.1.0 emenda o princípio 7 e a base tecnológica para o deploy no servidor interno (AD-002).

## Missão

Disponibilizar as skills publicadas pelo DOCS TDD ERP a clientes MCP por uma interface remota de consulta. A documentação continua responsável pela autoria e publicação do catálogo. O MCP consulta, valida e entrega conteúdo sob demanda.

## Princípios

1. **Fonte única.** Consumir o catálogo HTTP publicado. Não copiar a manutenção das skills para este repositório. Hash comprova correspondência com o manifesto recebido; não é assinatura independente da origem.
2. **Escopo pequeno.** Um serviço TypeScript, uma origem configurável, quatro ferramentas e cache em memória. Instalação local, execução de scripts, banco, painel, embeddings e múltiplos catálogos ficam fora do MVP.
3. **Protocolo oficial.** Usar SDK oficial MCP e Streamable HTTP. Não implementar JSON-RPC manualmente. Fixar dependências e versionar package-lock.json.
4. **Contratos explícitos.** Entradas, limites, saídas, erros e invalidação do cache são definidos antes do código. Uma resposta deve identificar sua origem e versão de catálogo.
5. **Conteúdo remoto é dado.** O servidor não executa nem promove instruções retornadas a política interna. O cliente decide como utilizar a skill.
6. **Limites de confiança.** As ferramentas não aceitam URL arbitrária. Requisições ficam na origem configurada e nos caminhos admitidos. Conferir hashes dos bytes antes de retornar conteúdo.
7. **Docker como entrega.** Imagem multi-stage, usuário não root, runtime compilado e sem volumes obrigatórios. Execução local publicada só em loopback; sem `ALLOWED_HOSTS`, o servidor aceita apenas hosts de loopback. O servidor interno do Jenkins (SRV15VM) recebe deploy somente pelo Jenkinsfile, a cada commit na `master` (AD-002). Sem .gitlab-ci.yml, Runner ou registry.
8. **Verificação por comportamento.** Testes nascem dos critérios EARS e rodam junto da tarefa que cria o comportamento. Fixtures tornam a suíte independente da internet. Conexão MCP real ao container é condição de conclusão do MVP.
9. **Rastreabilidade.** Toda alteração funcional aponta para requisito e tarefa. Uma tarefa concluída tem gate aprovado e commit atômico Conventional Commits com sua atualização documental.
10. **Evidência honesta.** Planejado, implementado e verificado são estados distintos. Validação estrutural dos documentos não comprova runtime. Verificador independente e sensor de discriminação encerram a implementação conforme TLC.

## Governança

A instrução explícita do usuário prevalece. Depois, aplicar esta constituição, as decisões ativas em .specs/STATE.md e os contratos da feature. Resolver conflito alterando os documentos afetados com motivo e impacto; não corrigir o conflito silenciosamente apenas no código.

Mudanças de princípio incrementam a versão deste documento e registram uma decisão quando houver impacto entre features. Mudanças de detalhe ficam no design da feature. Aprovação de implementação local não autoriza push, deploy ou publicação externa.

## Base tecnológica

Node.js 24, TypeScript strict, ESM e npm. SDK MCP TypeScript v2 com pacotes compatíveis verificados no início da implementação. Testes nativos Node com assert/strict; compilação dos testes antes da execução. Lint e formatação por ferramentas de desenvolvimento locais. Não adicionar infraestrutura de release além do Jenkinsfile (AD-002), nem hooks obrigatórios.

## Definição de pronto

Todos os critérios da feature têm evidência. Gates de qualidade passam. A imagem inicia e aceita chamadas MCP reais. O roteiro do README foi executado. O verificador independente registra PASS com file:line, comandos, resultados e sensor de discriminação. Se Docker estiver indisponível, a verificação de container permanece pendente e o MVP não é declarado concluído.
