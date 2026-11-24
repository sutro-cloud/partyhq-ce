# syntax=docker/dockerfile:1.7
# One image runs both services: the game (apps/server, port 3000, the default command) and the
# admin site (apps/admin-server, port 3100). Each serves its own built web app. Build from the
# repository root: `docker build -t playgiving .` (deploy/homelab/compose.yaml does this for you).
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile \
 && pnpm build \
 && CI=true pnpm install --frozen-lockfile --prod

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
COPY --from=build --chown=node:node /app /app
USER node
ENV NODE_ENV=production DATA_DIR=/data HOST=0.0.0.0
VOLUME /data
WORKDIR /app/apps/server
EXPOSE 3000 3100
CMD ["./node_modules/.bin/tsx", "src/index.ts"]
