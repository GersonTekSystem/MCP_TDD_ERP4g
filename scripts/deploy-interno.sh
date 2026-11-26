#!/bin/sh
# Publica o MCP no servidor interno do Jenkins (SRV15VM), conforme AD-002.
# Uso: sh scripts/deploy-interno.sh <imagem-candidata>
# Recria o container com a candidata e espera o health check por até 60 s.
# Se ela não ficar healthy, volta a imagem que rodava antes e sai com 1.
set -eu

candidate=${1:?uso: sh scripts/deploy-interno.sh <imagem-candidata>}
container=mcp-tdd-erp4g
repository=mcp-tdd-erp4g
health_timeout=60

run_container() {
  docker run -d --name "$container" --restart always \
    -p 3100:3000 \
    -e ALLOWED_HOSTS=192.168.254.230 \
    -e CATALOG_BASE_URL=https://tdd-erp.teksystem.com.br/ \
    --memory 256m \
    --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 \
    "$1" > /dev/null
}

wait_healthy() {
  elapsed=0
  while [ "$elapsed" -lt "$health_timeout" ]; do
    status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$container" 2> /dev/null || true)
    if [ "$status" = healthy ]; then
      return 0
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done
  return 1
}

candidate_id=$(docker inspect -f '{{.Id}}' "$candidate")
previous=$(docker inspect -f '{{.Image}}' "$container" 2> /dev/null || true)

docker rm -f "$container" > /dev/null 2>&1 || true

if run_container "$candidate" && wait_healthy; then
  docker tag "$candidate_id" "$repository:atual"
  if [ -n "$previous" ] && [ "$previous" != "$candidate_id" ]; then
    docker tag "$previous" "$repository:anterior"
  fi
  echo "deploy ok: $container healthy com $candidate ($candidate_id)"
  exit 0
fi

echo "deploy falhou: $container não ficou healthy em ${health_timeout}s com $candidate" >&2
docker logs --tail 20 "$container" >&2 || true
docker rm -f "$container" > /dev/null 2>&1 || true

if [ -z "$previous" ]; then
  echo "rollback: não havia imagem anterior; $container fica fora do ar" >&2
elif run_container "$previous" && wait_healthy; then
  echo "rollback: $container healthy de novo com a imagem anterior ($previous)" >&2
else
  echo "rollback: $container recriado com a imagem anterior ($previous), mas sem ficar healthy" >&2
fi
exit 1
