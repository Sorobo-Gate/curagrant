#!/usr/bin/env bash
set -euo pipefail

# CuraGrant local/staging health smoke test
# Usage: API_URL=http://localhost:8080 WEB_URL=http://localhost:3000 bash scripts/health-smoke.sh

API_URL="${API_URL:-http://localhost:8080}"
WEB_URL="${WEB_URL:-http://localhost:3000}"

echo "Checking Go API health at ${API_URL}/health ..."
curl -fsS "${API_URL}/health" | grep -q '"status":"ok"'
echo "  OK: /health"

echo "Checking public transparency endpoint at ${API_URL}/api/v1/public/transparency ..."
curl -fsS "${API_URL}/api/v1/public/transparency" | grep -q '"programmes"'
echo "  OK: /api/v1/public/transparency"

if curl -fsS -o /dev/null "${WEB_URL}" 2>/dev/null; then
  echo "  OK: Web portal reachable at ${WEB_URL}"
else
  echo "  INFO: Web portal not running at ${WEB_URL} (skipped)"
fi

echo "Smoke checks passed."
