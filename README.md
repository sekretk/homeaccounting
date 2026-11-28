# Home Accounting

Household expenses & incomes. npm-workspaces + Turborepo monorepo:

| Path                  | What                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `apps/web`            | Next.js 16 app (App Router, server actions), Auth.js v5 login with **Google** and **Yandex** |
| `packages/db`         | Prisma 7 schema, SQL migrations (incl. dictionary seeds), xlsx import script                 |
| `helm/homeaccounting` | Chart for the k3s cluster (Deployment, Service, Traefik Ingress, migration hook Job)         |

## Local development

```bash
cp .env.example .env            # fill OAuth creds + ALLOWED_EMAILS
docker compose up -d            # local Postgres 17
npm ci
npm run db:migrate              # apply migrations (+ dictionary seeds)
npm run dev                     # http://localhost:3000
```

Schema change: edit `packages/db/prisma/schema.prisma`, then `npm run db:migrate:dev -- --name <change>` and commit the generated migration.

### Importing historical data

The spreadsheet holds personal data and the repo is **public**, so it is git-ignored and never seeded via migrations.
Only the reference dictionaries (categories, tags, banks, income sources) are seeded by `…_seed_dictionaries`.
Import the history once, locally, against the target DB (refuses to run twice):

```bash
DATABASE_URL=... npm run db:import -- ../../Траты_Доходы.xlsx --dry-run
DATABASE_URL=... npm run db:import -- ../../Траты_Доходы.xlsx
```

For production, port-forward the shared Postgres (`kubectl -n db port-forward svc/postgres 5432`) and use the credentials from the `homeaccounting-db` secret.

## Login

Three ways to sign in: **email + password**, **Google**, **Yandex**. Only emails in `ALLOWED_EMAILS` can sign in, whichever method is used.

Passwords (scrypt-hashed, min 10 chars, 5 failed attempts → 15 min lockout):

- signed-in users set or change theirs at `/account`
- create a user / reset a password from the CLI (prompts, nothing echoed):

  ```bash
  DATABASE_URL=... npm run user:password -- you@example.com
  ```
 OAuth callback URLs:

- Google: `https://homeaccounting.boysthings.top/api/auth/callback/google`
- Yandex: `https://homeaccounting.boysthings.top/api/auth/callback/yandex` (scopes: `login:email`, `login:info`, `login:avatar`)

## Release

Every merge to `main` runs **Release**: build `linux/amd64` image → push to GHCR → `helm upgrade --atomic`.
The chart's `pre-install/pre-upgrade` hook Job runs `prisma migrate deploy` first; if it fails the release is rolled back and the old version keeps serving.

Cluster-side resources (owned by the `vds` repo, not this chart):

- namespace `homeaccounting`, ServiceAccount `deployer` → repo secret `KUBE_CONFIG`
- shared Postgres 17 at `postgres.db.svc.cluster.local`, secret `homeaccounting-db` (`DATABASE_URL`, `PG*`)

Auth config is kept in GitHub and synced to the cluster Secret `homeaccounting-auth` by every release
(changed values restart the pods; empty ones are skipped, so providers can be added one at a time):

| GitHub | Name |
|---|---|
| secret | `AUTH_SECRET` (random, already set), `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_YANDEX_ID`, `AUTH_YANDEX_SECRET` |
| variable | `ALLOWED_EMAILS` (comma-separated) |

```bash
gh secret set AUTH_GOOGLE_ID
gh secret set AUTH_GOOGLE_SECRET
gh variable set ALLOWED_EMAILS --body "a@gmail.com,b@yandex.ru"
gh workflow run release.yml   # apply without a code change
```

Logs: Grafana → Explore → VictoriaLogs, `kubernetes.pod_namespace:homeaccounting`.

## Automation (same as the cv repo)

- **Dependabot** — weekly npm / Docker / GitHub Actions updates (Prisma and Next/React grouped).
- **PR Check** — typecheck + build, migrations applied to a fresh Postgres + schema drift check, `npm audit` (prod, high+), Docker build, Helm lint; then auto-merge is enabled.
- Set `AUTOMERGE_TOKEN` (fine-grained PAT, contents+PRs write) as both an Actions **and** a Dependabot secret so auto-merged PRs trigger Release.
