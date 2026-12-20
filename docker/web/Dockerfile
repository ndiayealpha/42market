# syntax=docker/dockerfile:1
#
# apps/web (Next.js) production image: the `standalone` server (see
# apps/web/next.config.ts) — no node_modules install at run time, no
# devDependencies, non-root. Configuration (BACKEND_URL, SESSION_SECRET) is
# read at RUN time from the container environment, never baked in.

FROM node:22-alpine AS base
RUN corepack enable

# --- prune: keep only what apps/web needs ---
FROM base AS pruner
WORKDIR /app
COPY . .
RUN npx turbo prune @42markets/web --docker

# --- install + build ---
FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .
COPY turbo.json turbo.json
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm turbo run build --filter=@42markets/web

# --- runtime ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder --chown=appuser:appgroup /app/apps/web/.next/standalone ./
COPY --from=builder --chown=appuser:appgroup /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=appuser:appgroup /app/apps/web/public ./apps/web/public
# next/image keeps its converted images here; created up front with the right
# owner so the `web_image_cache` volume (docker-compose.prod.yml) starts
# writable by appuser instead of root.
RUN mkdir -p apps/web/.next/cache/images && chown -R appuser:appgroup apps/web/.next/cache
USER appuser
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/sw.js > /dev/null || exit 1
CMD ["node", "apps/web/server.js"]
