# The release API (apps/api) on Bun.
#   docker build -f deploy/api.Dockerfile -t openshen/api .
FROM oven/bun:1.4-slim AS build
WORKDIR /app
COPY package.json bun.lock tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/projects/package.json packages/projects/
RUN bun install --frozen-lockfile --production --filter '@openshen/api'
COPY packages/projects packages/projects
COPY apps/api/src apps/api/src
COPY apps/api/scripts apps/api/scripts

FROM oven/bun:1.4-slim
ENV NODE_ENV=production \
        HOST=0.0.0.0 \
        PORT=3001
WORKDIR /app
COPY --from=build --chown=root:root /app /app
USER bun
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["bun", "-e", "fetch('http://127.0.0.1:3001/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["bun", "apps/api/src/index.ts"]
