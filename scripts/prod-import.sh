#!/usr/bin/env bash
# Run SQL import scripts against production through the app (decision 0002).
#
#   npm run data:convert                     # → data/import.sql (git-ignored)
#   scripts/prod-import.sh data/import.sql
#
# Reads IMPORT_API_KEY from the cluster Secret (never printed), port-forwards to the pod (the key is
# only accepted over loopback, never via the public ingress) and POSTs each file as application/sql.
# Each file runs in one transaction; afterwards the app processes staged rows (review queue).
set -euo pipefail
[ $# -ge 1 ] || { echo "usage: $0 file.sql [file.sql ...]" >&2; exit 1; }
export KUBECONFIG="${KUBECONFIG:-$HOME/.kube/vds-homeaccounting-deployer.yaml}"
NS=homeaccounting
PORT="${PORT:-3300}"

KEY=$(kubectl -n "$NS" get secret homeaccounting-import -o jsonpath='{.data.IMPORT_API_KEY}' 2>/dev/null | base64 -d || true)
[ -n "$KEY" ] || { echo "no import key in the cluster — run scripts/import-key.sh first" >&2; exit 1; }

kubectl -n "$NS" port-forward deploy/homeaccounting "$PORT:3000" >/dev/null 2>&1 &
PF=$!
trap 'kill $PF 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -sf "localhost:$PORT/api/health" >/dev/null && break; sleep 1; done

for f in "$@"; do
  printf '%s: ' "$f"
  curl -sS --max-time 900 -H "Authorization: Bearer $KEY" -H 'Content-Type: application/sql' \
    --data-binary "@$f" "localhost:$PORT/api/import"
  echo
done
