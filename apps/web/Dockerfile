# Build from the repo root: docker build -f apps/web/Dockerfile .
FROM oven/bun:1.3.14-alpine AS build
WORKDIR /repo

# Every workspace manifest is required for --frozen-lockfile
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/cli/package.json apps/cli/
COPY packages/types/package.json packages/types/
COPY packages/client/package.json packages/client/
COPY packages/tsconfig/package.json packages/tsconfig/
RUN bun install --frozen-lockfile

COPY packages packages
COPY apps/web apps/web

ARG VITE_CADENCE_API_URL=https://api.noslop.tech
ARG CADENCE_VERSION
ENV VITE_CADENCE_API_URL=${VITE_CADENCE_API_URL} \
    CADENCE_VERSION=${CADENCE_VERSION} \
    DEPLOY_TARGET=node
RUN cd apps/web && bun run build

FROM oven/bun:1.3.14-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0

COPY --from=build --chown=bun:bun /repo/apps/web/dist ./dist
COPY --from=build --chown=bun:bun /repo/apps/web/server.ts ./server.ts

USER bun
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/healthz || exit 1

CMD ["bun", "server.ts"]
