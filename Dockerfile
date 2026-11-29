# syntax=docker/dockerfile:1.7
# One image, one service: the game server (apps/server, port 3000) serves the web app, the admin portal at
# /admin, and the API. Build from the repository root: `docker build -t partyhq .`
# (deploy/homelab/compose.local.yaml does this for you; compose.yaml runs a released image).
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

# Builds the web app. Its packages (React, pixi.js, Vite, and the rest) are only needed for this, so none of them ship.
FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile \
 && pnpm build

# Only what the server runs on: its production packages and those of the workspace packages it imports.
FROM base AS server
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    CI=true pnpm install --frozen-lockfile --prod --filter '@playgiving/server...'

FROM base AS runtime
ARG TARGETARCH
# ffmpeg merges Instagram video and audio; yt-dlp's standalone build needs no Python. yt-dlp changes
# often to keep up with the sites, so the image takes its latest release.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl ffmpeg \
 && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL -o /usr/local/bin/yt-dlp "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux$([ "$TARGETARCH" = arm64 ] && echo _aarch64)" \
 && chmod 755 /usr/local/bin/yt-dlp \
 && mkdir -p /data && chown node:node /data
COPY --from=server --chown=node:node /app /app
COPY --from=build --chown=node:node /app/apps/web/dist /app/apps/web/dist
# Starts as root, gives /data to PUID:PGID, then runs the app as that user (scripts/docker-entrypoint.sh).
COPY --chmod=755 scripts/docker-entrypoint.sh /usr/local/bin/partyhq-entrypoint
# The port inside the container stays 3000 whatever the app's own default; compose maps it to GAME_PORT on the host.
ENV NODE_ENV=production DATA_DIR=/data HOST=0.0.0.0 PORT=3000
VOLUME /data
WORKDIR /app/apps/server
EXPOSE 3000
ENTRYPOINT ["partyhq-entrypoint"]
CMD ["./node_modules/.bin/tsx", "src/index.ts"]
