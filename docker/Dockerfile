# syntax=docker/dockerfile:1
# Built by GitHub Actions and pulled by the VPS: building Next.js needs far more than 1 GB of RAM.

FROM node:25-alpine AS base
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# The config needs these to load; the real values are only given at runtime.
RUN PAYLOAD_SECRET=build-only DATABASE_URL=postgres://build:build@127.0.0.1:5432/build pnpm build

FROM node:25-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    TZ=Europe/Paris \
    MEDIA_DIR=/app/media
RUN apk add --no-cache tzdata \
 && addgroup -S -g 1001 nodejs \
 && adduser -S -u 1001 -G nodejs nextjs \
 && mkdir -p /app/media \
 && chown nextjs:nodejs /app/media
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
# Keep the heap small on a 1 GB VPS; database migrations run automatically at startup (prodMigrations).
CMD ["node", "--max-old-space-size=384", "server.js"]
