#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_DIR="$ROOT/../../logs"
mkdir -p "$LOG_DIR"

# Start backend if not running
if ! curl -fsS http://127.0.0.1:8000/health >/dev/null 2>&1; then
  nohup bash -lc "cd '$ROOT' && source .venv/bin/activate && uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000" \
    > "$LOG_DIR/ekobrain-backend.log" 2>&1 &
  sleep 2
fi

# Start frontend if not running
if ! curl -fsS http://127.0.0.1:5290 >/dev/null 2>&1; then
  nohup bash -lc "cd '$ROOT/frontend' && npm run dev -- --host 0.0.0.0 --port 5290" \
    > "$LOG_DIR/ekobrain-frontend.log" 2>&1 &
  sleep 2
fi

cd "$ROOT/deploy/nginx"
docker compose -f docker-compose.nginx.yml up -d

echo "NGINX proxy up: http://127.0.0.1:8088"
echo "Health: $(curl -fsS http://127.0.0.1:8088/api/health || echo FAIL)"
