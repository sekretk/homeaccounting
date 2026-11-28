# 0002 — Operator import over the API

- **Status:** Accepted
- **Date:** 2026-11-28
- **Related:** [0001 — Seed and import data](0001-seed-and-import-data.md)

## Context

Real data is imported by uploading JSON at `/import` (decision 0001), which needs a signed-in user.
Sign-in is Google/Yandex OAuth (browser only) or a password nobody has set in production, so an
operator — a person in a terminal or a coding agent — cannot import without the owner clicking
through the UI.

How it will actually be used:

- **Rarely**: the initial migration of the spreadsheet history, then occasional re-imports of
  corrected `unsorted.json` rows.
- **From a developer laptop** that already holds the namespace-scoped deployer kubeconfig
  (`~/.kube/vds-homeaccounting-deployer.yaml`). There is no need for imports from CI, from other
  machines or from the internet.

So the requirement is "scriptable from a laptop with cluster access", not "a public API".

## Decision

`POST /api/import` also accepts `Authorization: Bearer <IMPORT_TOKEN>`, **only for requests that reach
the pod over loopback — i.e. through `kubectl port-forward`**, never through the public ingress.

- `IMPORT_TOKEN`: random 64-hex-char GitHub Actions secret, synced into the cluster Secret
  `homeaccounting-auth` by every release (like the auth keys; a change restarts the pod).
- Loopback check, in `apps/web/src/app/api/import/route.ts`:
  - Next.js fills `X-Forwarded-For` with the socket address when the header is absent
    (`next/dist/server/base-server.js`), so a port-forwarded request arrives with
    `X-Forwarded-For` = `127.0.0.1` / `::1`; anything else is rejected.
  - Requests through Traefik carry `X-Real-Ip` and an `X-Forwarded-For` of the real client; Traefik
    discards client-supplied forwarding headers by default, so a caller on the internet cannot fake
    loopback. Token requests with `X-Real-Ip` are rejected outright.
- Constant-time token comparison; token callers get JSON instead of the browser redirect.
- **Runbook:** `scripts/prod-import.sh data/import.json data/unsorted.json` — reads the token from
  the cluster Secret (never printed or written to disk), port-forwards to the pod, uploads each file
  and prints the result. Requires `kubectl` + the deployer kubeconfig.

## Consequences

- Imports run end-to-end from the laptop, no browser needed. Holding the deployer kubeconfig already
  implies full control of the app (it can exec into the pod), so no new privilege is created; a leaked
  token alone is useless without cluster access.
- Imported rows have no `created_by` user.
- Revisit the loopback check if the cluster ever exposes the pod by another path that does not go
  through Traefik (a second ingress controller, NodePort, service mesh sidecar on localhost, or a
  Traefik config with `forwardedHeaders.insecure`).
- To rotate: set a new `IMPORT_TOKEN` (`openssl rand -hex 32 | gh secret set IMPORT_TOKEN`) and run a
  release.

## Alternatives considered

- **Browser session cookie copied into curl** — manual and expiring; not automation.
- **Token accepted over the public URL** — anyone with the token could write financial data from the
  internet; no legitimate caller needs that, every one of them has `kubectl`.
- **Forging a session with `AUTH_SECRET` / writing a password into a user account** — impersonates a
  real person; rejected.
- **Import CLI baked into the image, run via `kubectl exec`** — bundling Prisma and the import module
  as a standalone CLI is heavier than reusing the running app's route for a seldom task.
