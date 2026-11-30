# syntax=docker/dockerfile:1
#
# One image for both apps/api and apps/worker (they share almost their whole
# dependency graph — apps/worker imports apps/api's AppModule directly).
# docker-compose.yml builds this once per service and overrides `command:`
# to pick which app's dist/main.js actually runs.

FROM node:22-alpine AS base
RUN corepack enable

# --- prune: keep only what apps/api + apps/worker actually need ---
FROM base AS pruner
WORKDIR /app
COPY . .
RUN npx turbo prune @42markets/api @42markets/worker --docker

# --- install + build ---
FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .
COPY turbo.json turbo.json

# `prisma generate` (part of @42markets/db's build script) only needs
# DATABASE_URL to be a non-empty, well-formed URL — it never connects to it.
# The real one is injected at container *runtime* via docker-compose, never
# baked into the image.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN pnpm turbo run build --filter=@42markets/api --filter=@42markets/worker

# devDependencies (typescript, nest-cli, jest, prisma CLI, turbo, ...) were
# only needed to produce dist/ above — drop them from the image.
RUN pnpm install --prod --frozen-lockfile

# --- runtime ---
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder --chown=appuser:appgroup /app .
USER appuser

CMD ["node", "apps/api/dist/main.js"]
