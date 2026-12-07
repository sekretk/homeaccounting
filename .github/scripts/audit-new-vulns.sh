#!/usr/bin/env bash
# Fails only when the PR adds high/critical advisories (production deps) that the base branch
# doesn't already have. Advisories already on the base branch are reported as warnings, so a newly
# published advisory never blocks every PR at once (including the fix PRs).
# Usage: audit-new-vulns.sh <base-ref>   (e.g. origin/main)
set -euo pipefail
base="$1"

ids() { # high/critical advisory URLs from `npm audit --json` on stdin
  jq -r '[.vulnerabilities[]?.via[]? | objects | select(.severity == "high" or .severity == "critical") | .url] | unique[]'
}

npm audit --omit=dev --json > /tmp/head.json || true
ids < /tmp/head.json | sort > /tmp/head.ids

# Audit the base lockfile in place (workspaces need the repo layout), then restore the PR's.
cp package-lock.json /tmp/head-lock.json
trap 'cp /tmp/head-lock.json package-lock.json' EXIT
git show "$base:package-lock.json" > package-lock.json
npm audit --omit=dev --json > /tmp/base.json || true
cp /tmp/head-lock.json package-lock.json
jq -e '.vulnerabilities' /tmp/base.json > /dev/null || { echo "::error::Base audit failed"; cat /tmp/base.json; exit 1; }
ids < /tmp/base.json | sort > /tmp/base.ids

existing=$(comm -12 /tmp/head.ids /tmp/base.ids)
added=$(comm -23 /tmp/head.ids /tmp/base.ids)

for u in $existing; do echo "::warning title=Known vulnerability (already on base)::$u"; done
if [ -n "$added" ]; then
  for u in $added; do echo "::error title=New vulnerability added by this PR::$u"; done
  npm audit --omit=dev --audit-level=high || true
  exit 1
fi
echo "No new high/critical vulnerabilities (known on base: $(echo "$existing" | grep -c . || true))."
