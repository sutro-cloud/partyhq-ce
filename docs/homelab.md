# Run PartyHQ on a home server

This runs PartyHQ on an always-on machine with Docker Compose. One container serves everything: the game for phones and the TV, and the admin portal at `/admin`. The files are in `deploy/homelab/`:

| File | Use it to |
| --- | --- |
| `compose.yaml` | Run a released image from `ghcr.io/sutro-cloud/partyhq-oss`. `PARTYHQ_VERSION` in `.env` picks it: `latest`, or a version such as `v0.3`. |
| `compose.tunnel.yaml` | The same, plus a [Cloudflare Tunnel](#choose-your-address) for public HTTPS without opening ports. |
| `compose.local.yaml` | Build the image from your checkout, with the tunnel behind `--profile tunnel`. Use it to try changes before a release, or on an arm64 machine (releases are built for x86_64 only unless made with `PLATFORMS=linux/amd64,linux/arm64`). |

All three are the same Compose project with the same volume, so switching between them keeps your data.

| Container | What it is |
| --- | --- |
| `game` | The PartyHQ server, on port 8022 of this machine (`GAME_PORT`); inside Docker it listens on 3000. |
| `tunnel` | Optional. A Cloudflare Tunnel for public HTTPS without opening ports. |

The `partyhq_data` volume holds the database, its secret key, and every upload. The image includes ffmpeg and yt-dlp, for Instagram videos and YouTube songs.

**You need** Docker with the Compose plugin (v2), about 2 GB of free memory, and a few GB of local disk (x86_64 or arm64, such as a Raspberry Pi 4 or 5). Keep the volume on a local disk: SQLite doesn't work over NFS or SMB.

## Set it up

```sh
git clone <your repository URL> partyhq
cd partyhq/deploy/homelab
cp .env.example .env        # every setting is optional; see below
docker compose up -d        # or: docker compose -f compose.local.yaml up -d --build
docker compose ps           # "healthy" within a minute
```

While the repository is private, pulling the release needs `docker login ghcr.io` first, with a GitHub token that has `read:packages`.

Then open `http://<server address>:8022`. A fresh install opens the setup wizard: make your admin account and, optionally, add your OpenAI and Gemini keys. Whoever opens a fresh install first becomes its admin, so do this before you share the address. Then click **New room**.

`.env` settings for this setup:

| Setting | When to set it |
| --- | --- |
| `PARTYHQ_VERSION` | You want to stay on a release, such as `v0.4`, instead of `latest`. |
| `PUID`, `PGID` | You keep the data in a folder of this machine owned by another user (see [Keep the data in a folder](#keep-the-data-in-a-folder-a-nas-share)). |
| `CUSTOM_DOMAIN` | People open the app on a domain, such as `party.example.com`. |
| `SECURE_COOKIES=true` | Everyone opens it at an `https://` address. |
| `TRUST_PROXY` | It runs behind your own reverse proxy (set the proxy's address). |
| `ALLOW_MULTIPLE_ADMINS=true` | Others should make their own admin accounts. Leave it off on a public address. |
| `SECRET_KEY` | You want the encryption key kept out of the volume (see [Backups](#back-up-and-restore)). |

## Choose your address

**LAN only.** Leave `CUSTOM_DOMAIN` empty. Everyone opens `http://192.168.1.20:8022` (your server's address), and you open `/admin` there. Plain http is fine on a network you trust.

**Your own reverse proxy** (Caddy, Traefik, Nginx Proxy Manager). Point a hostname at port 8022 with WebSockets passed through (on by default in Caddy and Traefik; turn on **Websockets Support** in Nginx Proxy Manager). Raise any upload limit: videos can be up to 800 MB.

```
# Caddyfile
party.example.com {
	reverse_proxy 192.168.1.20:8022
}
```

```sh
# .env
CUSTOM_DOMAIN=party.example.com
SECURE_COOKIES=true          # leave out if guests also use the plain http LAN address
TRUST_PROXY=192.168.1.10     # the proxy's address
```

**Cloudflare Tunnel.** HTTPS on your domain with no open ports (the domain's DNS must be on Cloudflare).

1. In Cloudflare, open **Zero Trust → Networks → Tunnels → Create a tunnel**, choose **Cloudflared**, and copy the token from the install command.
2. In `.env`, set `CLOUDFLARE_TUNNEL_TOKEN`, `CUSTOM_DOMAIN=party.example.com`, and `SECURE_COOKIES=true`.
3. In the tunnel's **Public hostnames**, point `party.example.com` at `http://game:3000`.
4. Start with `docker compose -f compose.tunnel.yaml up -d` (or `docker compose -f compose.local.yaml --profile tunnel up -d --build` from your checkout).

Cloudflare's free plan caps uploads at 100 MB, so upload bigger videos from the LAN address. Behind the tunnel, all guests share one login limit (10 tries a minute), which is fine for a family party.

## Day to day

Run these from `deploy/homelab/`. With another file, add `-f compose.tunnel.yaml` or `-f compose.local.yaml` after `docker compose`.

| Task | Command |
| --- | --- |
| Update | `docker compose pull && docker compose up -d` (a release), or `git pull && docker compose -f compose.local.yaml up -d --build` (your checkout) |
| Restart or stop | `docker compose restart` / `docker compose stop` (the data stays) |
| Logs | `docker compose logs -f game` |
| Load a party file | `docker compose cp ../../seed/party.json game:/tmp/party.json && docker compose exec game ./node_modules/.bin/tsx src/seed.ts <room> /tmp/party.json` |
| Give a room to an admin | `docker compose exec game ./node_modules/.bin/tsx src/assignRoom.ts <room> <username>` |
| Reset an admin password | `(read -rsp 'New password: ' NEW_PASSWORD && export NEW_PASSWORD && echo && docker compose exec -e NEW_PASSWORD game ./node_modules/.bin/tsx src/setPassword.ts <username>)` |

## Back up and restore

Back up the whole volume. It includes `secret.key`, which unlocks the saved AI keys and Wi-Fi, so keep backups private. Without the key, a restore keeps everything else, but the AI keys and Wi-Fi have to be typed in again. To keep the key out of backups, set `SECRET_KEY` in `.env` and store it somewhere safe; the next start moves everything to it and deletes `secret.key`.

```sh
# Back up
docker compose stop
docker run --rm -v partyhq_data:/data -v "$PWD":/backup busybox tar czf /backup/partyhq-$(date +%F).tgz -C /data .
docker compose start

# Restore
docker compose stop
docker run --rm -v partyhq_data:/data -v "$PWD":/backup busybox sh -c 'rm -rf /data/* && tar xzf /backup/partyhq-2026-11-23.tgz -C /data && chown -R 1000:1000 /data'
docker compose start
```

**Bring over data from `just start`.** Copy the repository's `data/` folder into the volume before you open the app, so the setup wizard doesn't run on an empty database. If that `.env` sets `SECRET_KEY`, use the same one here.

```sh
docker compose stop
docker run --rm -v partyhq_data:/data -v /path/to/repo/data:/from busybox sh -c 'rm -rf /data/* && cp -a /from/. /data/ && chown -R 1000:1000 /data'
docker compose start
```

**Upgrading from a version whose volume was `playgiving_data`.** The Compose project is now `partyhq`. Copy the old volume once, then start as usual:

```sh
docker run --rm -v playgiving_data:/from -v partyhq_data:/data busybox sh -c 'cp -a /from/. /data/'
```

## Keep the data in a folder (a NAS share)

The app runs as user `1000` (`PUID` and `PGID` in `.env`), and it must be able to write to its data folder. To keep the data in a folder of this machine instead of the `partyhq_data` volume, replace `data:/data` in the compose file with the folder, such as `/volume2/docker/partyhq/data:/data`, and then do one of these:

- Run the app as the folder's owner: run `id` as that user, and set `PUID` and `PGID` in `.env` to what it prints. On Synology this is often `1026` and `100`.
- Or give the folder to user 1000: `sudo chown -R 1000:1000 /volume2/docker/partyhq/data`.

If the app can't write there, it stops at start with a message that names the folder and the user it runs as (`docker compose logs game`). The restore commands above end with `chown -R 1000:1000`: use your `PUID:PGID` there if you changed them.
