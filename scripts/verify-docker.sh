#!/usr/bin/env bash
# Verify the container path on a host that has Docker.
#
#   bash scripts/verify-docker.sh              # check compose syntax only
#   bash scripts/verify-docker.sh --build      # also build the image
#   bash scripts/verify-docker.sh --build --run # also start it and probe /health
#
# Nothing here runs on a host without Docker; the script says so and exits 2.

set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed on this machine."
  echo "Run this script on a host with Docker, or keep systemd and mark the container files dev-only."
  exit 2
fi

echo "== 1. compose config =="
docker compose config --quiet
echo "compose config: OK"

if [[ "${1:-}" != "--build" && "${2:-}" != "--build" ]]; then
  echo "Done (syntax only). Add --build to build the image."
  exit 0
fi

echo "== 2. build image =="
docker build -t veltruvia-server:verify .
echo "build: OK"

if [[ "${1:-}" != "--run" && "${2:-}" != "--run" ]]; then
  echo "Done (build only). Add --run to start it and probe /health."
  exit 0
fi

echo "== 3. start and probe =="
if [[ ! -f .env ]]; then
  echo "Missing .env in the repo root. Copy the server .env.example and fill it in."
  exit 1
fi
docker run -d --name veltruvia-verify --env-file .env -p 127.0.0.1:3999:3000 \
  -v "$PWD/data:/data" veltruvia-server:verify >/dev/null
trap 'docker rm -f veltruvia-verify >/dev/null 2>&1 || true' EXIT
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3999/health >/dev/null 2>&1; then
    echo "health: OK"
    echo "Run the smoke test against it, then remove the container:"
    echo "  BASE_URL=http://127.0.0.1:3999 npx playwright test --config=e2e/playwright.config.ts"
    exit 0
  fi
  sleep 1
done
echo "health: FAILED (no response in 30 s). Read logs: docker logs veltruvia-verify"
exit 1
