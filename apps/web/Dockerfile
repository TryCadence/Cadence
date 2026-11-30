# Cadence website (noslop.tech) as a standalone Bun server.
# Build from the REPO ROOT (the site depends on workspace packages):
#   docker build -f apps/web/Dockerfile -t cadence-web \
#     --build-arg VITE_CADENCE_API_URL=https://api.noslop.tech .

# --- Build stage ---
FROM oven/bun:1.3.14-alpine AS build
WORKDIR /repo

# Manifests first so the dependency layer caches across source changes.
# Every workspace's package.json must exist for --frozen-lockfile.
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/cli/package.json apps/cli/
COPY packages/types/package.json packages/types/
COPY packages/client/package.json packages/client/
COPY packages/tsconfig/package.json packages/tsconfig/
RUN bun install --frozen-lockfile

COPY packages packages
COPY apps/web apps/web

# Baked into the client bundle at build time.
ARG VITE_CADENCE_API_URL=https://api.noslop.tech
ARG CADENCE_VERSION
ENV VITE_CADENCE_API_URL=${VITE_CADENCE_API_URL} \
    CADENCE_VERSION=${CADENCE_VERSION} \
    DEPLOY_TARGET=node
RUN cd apps/web && bun run build

# --- Runtime stage ---
FROM oven/bun:1.3.14-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0

# dist/server is fully bundled (ssr.noExternal), so no node_modules are needed.
COPY --from=build --chown=bun:bun /repo/apps/web/dist ./dist
COPY --from=build --chown=bun:bun /repo/apps/web/server.ts ./server.ts

USER bun
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/healthz || exit 1

CMD ["bun", "server.ts"]
