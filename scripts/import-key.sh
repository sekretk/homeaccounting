#!/usr/bin/env bash
# Create or rotate the operator import API key (decision 0002). The key exists only in the cluster
# Secret homeaccounting-import — never in git or GitHub — and is never printed.
#
#   scripts/import-key.sh          # create if missing
#   scripts/import-key.sh --rotate # replace with a new key
set -euo pipefail
export KUBECONFIG="${KUBECONFIG:-$HOME/.kube/vds-homeaccounting-deployer.yaml}"
NS=homeaccounting
if kubectl -n "$NS" get secret homeaccounting-import >/dev/null 2>&1 && [ "${1:-}" != "--rotate" ]; then
  echo "homeaccounting-import already exists (use --rotate to replace the key)"
  exit 0
fi
kubectl -n "$NS" create secret generic homeaccounting-import \
  --from-literal=IMPORT_API_KEY="$(openssl rand -hex 32)" \
  --dry-run=client -o yaml | kubectl apply -f - >/dev/null
# env vars are read at start: restart so the app picks up the key
kubectl -n "$NS" rollout restart deploy/homeaccounting >/dev/null
kubectl -n "$NS" rollout status deploy/homeaccounting --timeout=180s
echo "import key set"
