# The static site (apps/web, built with Next.js) served by NGINX, which also proxies /api/.
#   docker build -f deploy/web.Dockerfile -t openshen/web .
FROM oven/bun:1.4-slim AS bun

FROM node:22-bookworm-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/projects/package.json packages/projects/
RUN bun install --frozen-lockfile
COPY resources resources
COPY packages packages
COPY apps/web apps/web
ARG SITE_URL=https://openshen.net
ENV SITE_URL=${SITE_URL} \
        NEXT_TELEMETRY_DISABLED=1
RUN cd apps/web && bun run build

FROM nginx:1.29-alpine
RUN rm -f /etc/nginx/conf.d/default.conf \
 && mkdir -p /var/www/certbot /var/cache/nginx/openshen_api
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/conf.d/ /etc/nginx/conf.d/
COPY nginx/snippets/ /etc/nginx/snippets/
COPY nginx/local/ /etc/nginx/local/
# In Compose the API is the `api` service, not localhost.
COPY deploy/nginx-upstream.conf /etc/nginx/conf.d/01-upstream.conf
COPY --from=build /app/apps/web/out /srv/openshen.net/web
EXPOSE 80 443
