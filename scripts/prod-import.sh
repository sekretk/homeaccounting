#!/usr/bin/env bash
# Import JSON files into production without a browser (decision 0002).
#
#   scripts/prod-import.sh data/import.json [data/unsorted.json ...]
#
# Needs the namespace deployer kubeconfig (KUBECONFIG, default ~/.kube/vds-homeaccounting-deployer.yaml).
# The token is read from the cluster Secret and never printed; the request goes through a
# port-forward to the pod, so it never touches the public ingress.
set -euo pipefail
[ $# -ge 1 ] || { echo "usage: $0 file.json [file.json ...]" >&2; exit 1; }
export KUBECONFIG="${KUBECONFIG:-$HOME/.kube/vds-homeaccounting-deployer.yaml}"
NS=homeaccounting
PORT="${PORT:-3300}"

TOKEN=$(kubectl -n "$NS" get secret homeaccounting-auth -o jsonpath='{.data.IMPORT_TOKEN}' | base64 -d)
[ -n "$TOKEN" ] || { echo "IMPORT_TOKEN is not in the cluster secret yet (run a release)" >&2; exit 1; }

kubectl -n "$NS" port-forward deploy/homeaccounting "$PORT:3000" >/dev/null 2>&1 &
PF=$!
trap 'kill $PF 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -sf "localhost:$PORT/api/health" >/dev/null && break; sleep 1; done

for f in "$@"; do
  printf '%s: ' "$f"
  curl -sS --max-time 600 -H "Authorization: Bearer $TOKEN" -F "file=@$f;type=application/json" \
    "localhost:$PORT/api/import"
  echo
done
