# Execu??o knowledge-tools

Implementing. Commits locais; sem push, deploy ou altera??o do portal. Valida??o independente reservada ao verificador ap?s T12.

## Reconcilia??o e baseline

Planejamento e3fb671; merge local d2e0fca de origin/master 9614c34. STATE conciliou AD-002 e preservou handoff hist?rico. Constitui??o 1.1.0, Jenkinsfile e ALLOWED_HOSTS preservados. Baseline real: npm test, 4 unit?rios + 17 integra??o = 21, todos pass, zero skip.

## T1

Assumptions: adotar defaults aprovados; pr?ximo ID AD-003 e versão 1.2.0 livres. Files: CONSTITUTION.md, STATE e status/rastreabilidade SDD. Success: revis?o dos seis pontos da emenda e validadores documentais.

Emenda explicita miss?o, escopo hist?rico, sete tools/prompts, wrappers gerados, vers?es distintas e integridade agregada. AD-002 e princ?pio 7 preservados. Nenhuma altera??o funcional. Gate: validate_spec/validate_tasks, zero erros (aviso esperado T1 sem testes); git diff --check verde. Contagem baseline 21.

Adequacy A/C: T1 não cria comportamento execut?vel e a matriz exige none; seis pontos do design conferidos em CONSTITUTION e AD-003. B: sem testes rasos; D: AGENTS/CONSTITUTION/tasks seguidos. Status: Implemented, não Verified.
