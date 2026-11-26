# deploy-servidor-interno proofs

**HEAD**: 5167680
**Tree**: clean
**Shell**: /bin/sh
**Result**: 20 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run integration / ✔ host: sem ALLOWED_HOSTS só o loopback é aceito` | pass |
| C2 | `run integration / ✔ host: hostname de ALLOWED_HOSTS é aceito em qualquer porta` | pass |
| C3 | `run integration / ✔ host: loopback continua aceito com ALLOWED_HOSTS definida` | pass |
| C4 | `run integration / ✔ host: hostname fora de ALLOWED_HOSTS recebe 403` | pass |
| C5 | `run integration / ✔ config: ALLOWED_HOSTS normaliza hostnames e rejeita porta, esquema, caminho, credenciais e` | pass |
| C6 | `run integration / ✔ host: sem HOST o servidor escuta só em 127.0.0.1` | pass |
| C7 | `walk - docker inspect mcp-tdd-erp4g no SRV15VM mostra RestartPolicy.Name=always` | pass (Walked) |
| C8 | `walk - docker port mcp-tdd-erp4g no SRV15VM mostra 3000/tcp -> 0.0.0.0:3100` | pass (Walked) |
| C9 | `walk - docker inspect mcp-tdd-erp4g no SRV15VM mostra HostConfig.Memory=268435456` | pass (Walked) |
| C10 | `walk - docker inspect mcp-tdd-erp4g no SRV15VM mostra LogConfig json-file com max-size=10m e max-file=3` | pass (Walked) |
| C11 | `npm run smoke -- http://192.168.254.230:3100/mcp live` | pass |
| C12 | `walk - scripts/deploy-interno.sh com uma candidata sem healthcheck sai com 1 e docker inspect mostra o contain` | pass (Walked) |
| C13 | `walk - o build da branch no job do Jenkins mostra o estágio Testes e os estágios Imagem, Deploy e Smoke pulado` | pass (Walked) |
| C14 | `walk - o build da master depois do merge mostra Imagem e Deploy, e docker inspect mostra o label org.openconta` | pass (Walked) |
| C15 | `walk - o build da master depois do merge mostra o estágio Smoke verde` | pass (Walked) |
| C16 | `walk - claude mcp add --transport http tdd-erp4g http://192.168.254.230:3100/mcp num diretório temporário, e c` | pass (Walked) |
| Build | `npm run build` | pass |
| Build | `npm run typecheck` | pass |
| Build | `npm run lint` | pass |
| Build | `npm run format:check` | pass |

## Output

`Run integration` - exit 0

```
✔ smoke: rejeita erro e representações divergentes da Tool (0.437178ms)
✔ core: HTTP expõe health, protege Origin e atende cliente MCP stateless (3208.985676ms)
✔ host: sem ALLOWED_HOSTS só o loopback é aceito (6.022456ms)
✔ host: hostname de ALLOWED_HOSTS é aceito em qualquer porta (1.62723ms)
✔ host: loopback continua aceito com ALLOWED_HOSTS definida (2.176344ms)
✔ host: hostname fora de ALLOWED_HOSTS recebe 403 (1.669001ms)
✔ host: sem HOST o servidor escuta só em 127.0.0.1 (0.619731ms)
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3531.744038
```

`npm run smoke -- http://192.168.254.230:3100/mcp live` - exit 0

```
> mcp-tdd-erp4g@0.1.0 smoke
> node scripts/smoke.mjs http://192.168.254.230:3100/mcp live

{"ok":true,"mode":"live","endpoint":"http://192.168.254.230:3100/mcp","tools":["get_project_context","get_skill","get_skill_file","list_skills"],"skill":"consultar-docs-tdd","file":"SKILL.md","sourceUrl":"https://tdd-erp.teksystem.com.br/skills/index.json","catalogVersion":"f94e57592e00b8db092874144cfd5c6427be3dabef0ec5c4c935626930d9bfb0"}
```
