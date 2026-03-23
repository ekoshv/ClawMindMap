#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/deploy/nginx"
docker compose -f docker-compose.nginx.yml down

echo "NGINX proxy stopped"
