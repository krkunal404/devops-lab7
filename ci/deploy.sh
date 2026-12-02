#!/usr/bin/env bash
# Deploy one environment as a Docker container, check its health, roll back if unhealthy.
# Usage: ci/deploy.sh <staging|production> <host-port>
# Needs: IMAGE, VERSION (set by the Jenkinsfile). Optional: SIMULATE_BAD_RELEASE=true
set -euo pipefail

ENV_NAME="$1"
HOST_PORT="$2"
NAME="bmw-m4-${ENV_NAME}"
NET="cicd-net"
BAD="${SIMULATE_BAD_RELEASE:-false}"

docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET" >/dev/null

# Remember what runs now, so we can go back to it.
PREVIOUS_IMAGE="$(docker inspect --format '{{.Config.Image}}' "$NAME" 2>/dev/null || true)"
echo "→ ${ENV_NAME}: currently running: ${PREVIOUS_IMAGE:-nothing}"
echo "→ ${ENV_NAME}: deploying ${IMAGE}:${VERSION} on port ${HOST_PORT}"

start() {  # start <image> <bad-release-flag>
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --network "$NET" -p "${HOST_PORT}:3000" \
    -e APP_ENV="$ENV_NAME" -e APP_VERSION="${1##*:}" -e BREAK_HEALTH="$2" \
    --restart unless-stopped "$1" >/dev/null
}

healthy() {  # waits up to 30 s for /health
  for _ in $(seq 1 15); do
    if curl -sf "http://${NAME}:3000/health" >/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}

start "${IMAGE}:${VERSION}" "$BAD"

if healthy; then
  echo "✔ ${ENV_NAME}: ${VERSION} is healthy → http://localhost:${HOST_PORT}"
  curl -s "http://${NAME}:3000/api/info"; echo
  exit 0
fi

echo "✖ ${ENV_NAME}: ${VERSION} failed its health check. Evidence:"
curl -s "http://${NAME}:3000/health" || true; echo
docker logs --tail 20 "$NAME" || true

if [ -n "$PREVIOUS_IMAGE" ]; then
  echo "↩ rolling back ${ENV_NAME} to ${PREVIOUS_IMAGE}"
  start "$PREVIOUS_IMAGE" false
  healthy && echo "✔ rollback done: ${PREVIOUS_IMAGE} is serving again"
else
  echo "↩ nothing to roll back to: removing the broken container"
  docker rm -f "$NAME" >/dev/null
fi
exit 1
