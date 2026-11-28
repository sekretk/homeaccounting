# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /repo

FROM base AS deps
COPY package.json package-lock.json .npmrc ./
COPY apps/web/package.json apps/web/
COPY packages/db/package.json packages/db/
RUN npm ci

FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run db:generate && npm run build -w @homeaccounting/web

# Minimal toolset for `prisma migrate deploy` (used by the Helm pre-upgrade Job)
FROM base AS migrate
WORKDIR /migrate
COPY .npmrc ./
RUN npm init -y >/dev/null && npm install --omit=dev prisma@7.10.1 && npm cache clean --force
COPY packages/db/prisma ./prisma
COPY packages/db/prisma.config.ts ./

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=migrate --chown=node:node /migrate /migrate
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
