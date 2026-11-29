# syntax=docker/dockerfile:1
# Al Qarib GTB sandbox — one image for the web application and the worker.
# SANDBOX ONLY: synthetic data, simulated core and rails. Not a production image:
# it keeps the full dependency set so the reviewed migration and seed commands can run in it.

FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
# openssl: needed by Prisma's migration engine. pnpm is installed for every user so that
# nothing has to be downloaded when a container starts.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g pnpm@10.28.0
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml .npmrc prisma.config.ts ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile
COPY . .
# Non-secret identifier of this build; it also versions the service-worker cache.
ARG BUILD_ID=""
RUN BUILD_ID="${BUILD_ID:-image-$(date -u +%Y%m%d%H%M%S)}" pnpm build

FROM base AS runtime
ENV NODE_ENV=production PORT=3000 STORAGE_PATH=/data/storage
COPY --from=build --chown=node:node /app /app
# Private files (uploads, reports, receipts) live outside the web root, on a volume.
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
EXPOSE 3000
CMD ["sh", "scripts/container-start.sh"]
