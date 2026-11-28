# Run it on a homelab server with Docker Compose

This runs the whole app on one always-on machine: the game that phones and the TV open, and the admin portal at `/admin` where you make rooms and add the AI keys. Both are one service. Everything is in `deploy/homelab/`.

| Container | What it is | Port |
| --- | --- | --- |
| `game` | The server. It serves the web app, the admin portal, the API, and live updates. | `3000` (`GAME_PORT`) |
| `tunnel` | Optional. A Cloudflare Tunnel for public HTTPS with no open ports. | none |

The `game` container is built from the repository's `Dockerfile`. Its Docker volume, `playgiving_data`, holds the SQLite database, the secret key that encrypts the AI keys and Wi-Fi in it, and every upload. The image includes ffmpeg and the latest yt-dlp, for Instagram videos and YouTube songs.

## What you need

- Docker with the Compose plugin (`docker compose version` prints v2 or later).
- About 2 GB of free memory and a few GB of disk for uploads. x86_64 and arm64 (a Raspberry Pi 4 or 5, say) both work.
- A local disk for the Docker volume. SQLite's file locks don't work over NFS or SMB, so don't put the volume on a network share.

## Set it up

1. Get the code onto the server.

	```sh
	git clone <your repository URL> playgiving
	cd playgiving/deploy/homelab
	cp .env.example .env
	```

2. Fill in `.env`. Every setting is optional:
	- `CUSTOM_DOMAIN`, if people will open the app on a domain. See [Choose your address](#choose-your-address).
	- `SECURE_COOKIES=true`, if everyone opens it at an `https://` address.
	- `ALLOW_MULTIPLE_ADMINS=true`, if more people should make their own admin accounts. Leave it off on a public address, or anyone can make one.

	The admin account and the AI keys don't go in `.env`. You make them in the app in step 4.

3. Build and start.

	```sh
	docker compose up -d --build
	docker compose ps        # it should say "healthy" within a minute
	docker compose logs -f   # Ctrl+C to stop following
	```

	The server migrates the database on every start.

4. Open the app, at `http://<this server's address>:3000` or your domain. A fresh install sends every page to `/admin`, where a setup wizard makes the admin account (a display name, a username, and a password) and asks for the OpenAI and Gemini keys. The keys are optional, and you can add them later under **AI keys**. Whoever opens a fresh install first becomes its admin, so do this yourself before you share the address. Then make your first room on **New room**.

	If you copied a database from an older version, the first account you make takes every room without an owner. Accounts that already had a username and a password keep working. To give a room to another account:

	```sh
	docker compose exec game ./node_modules/.bin/tsx src/assignRoom.ts rc2026 <username>
	```

## Choose your address

Phones, the TV, and the admin portal all work at plain `http://` on your Wi-Fi. Pick one of these.

### A. LAN only, no domain

Leave `CUSTOM_DOMAIN` empty. Everyone opens the server's LAN address, such as `http://192.168.1.20:3000`, and you open `http://192.168.1.20:3000/admin`. Plain http means your admin password crosses the Wi-Fi unencrypted, which is fine on a network you trust.

### B. Your own reverse proxy

If the homelab already runs Caddy, Traefik, or Nginx Proxy Manager with a domain, point one hostname at port 3000. The game uses WebSockets on `/socket.io/`, so the proxy must pass them through. Caddy and Traefik do this by default; in Nginx Proxy Manager, turn on **Websockets Support**.

```
# Caddyfile
play.example.com {
	reverse_proxy 192.168.1.20:3000
}
```

```sh
CUSTOM_DOMAIN=play.example.com
SECURE_COOKIES=true
TRUST_PROXY=192.168.1.10     # the proxy's address
```

The admin portal is at `https://play.example.com/admin`. `SECURE_COOKIES=true` keeps the login cookies off plain http. Leave it out if guests will also use the LAN address (`http://192.168.1.20:3000`): with it on, logins there don't stick. `TRUST_PROXY` lets the login limits count each guest instead of the proxy.

Uploads (videos up to 800 MB) go through the proxy. If it caps request bodies, as Nginx does at 1 MB by default, raise the cap for `play.example.com`.

### C. Cloudflare Tunnel

This is what the cloud plan uses too. Cloudflare serves HTTPS on your domain and reaches the server through an outbound connection, so you open no ports on your router. The domain's DNS must be on Cloudflare.

1. In the Cloudflare dashboard, open **Zero Trust → Networks → Tunnels**, and click **Create a tunnel**. Choose **Cloudflared**, name it, and copy the token from the install command (the long string after `--token`).
2. Put it in `.env` as `CLOUDFLARE_TUNNEL_TOKEN`.
3. In the tunnel's **Public hostnames**, add `play.example.com` to service `http://game:3000`.
4. Set `CUSTOM_DOMAIN=play.example.com` and `SECURE_COOKIES=true`, then start with the tunnel:

	```sh
	docker compose --profile tunnel up -d
	```

Cloudflare's free plan caps uploads at 100 MB a request, so larger videos must be uploaded from the LAN address instead. That address is plain http, so logging in there needs `SECURE_COOKIES` off; turn it off for the upload, or keep videos under 100 MB.

Behind the tunnel, the server sees every request coming from it. Its limit of 10 login attempts a minute per address then applies to everyone together, on the game and the admin portal alike. That's fine for a family party. Fixing it is on the launch plan ([public-launch-plan.md](public-launch-plan.md)).

## Day to day

| Task | Command (from `deploy/homelab/`) |
| --- | --- |
| Update to the latest code | `git pull && docker compose up -d --build` |
| Restart | `docker compose restart` |
| Stop | `docker compose stop` (the data stays) |
| Follow the logs | `docker compose logs -f game` |
| Load a party file | `docker compose cp ../../seed/party.json game:/tmp/party.json && docker compose exec game ./node_modules/.bin/tsx src/seed.ts <room> /tmp/party.json` |
| Give a room to an account | `docker compose exec game ./node_modules/.bin/tsx src/assignRoom.ts <room> <username>` |
| Reset a forgotten admin password | `(read -rsp 'New password: ' NEW_PASSWORD && export NEW_PASSWORD && echo && docker compose exec -e NEW_PASSWORD game ./node_modules/.bin/tsx src/setPassword.ts <username>)` |

## Back up and restore

Everything lives in the `playgiving_data` volume, including `secret.key`, the key that encrypts the AI keys and the party Wi-Fi in the database. Back it up with the data: a database restored without its key keeps everything else, but the AI keys and Wi-Fi read as unset and have to be typed in again. The key in the archive unlocks those values, so keep the archive private. To keep the key out of backups instead, set `SECRET_KEY` in `.env` (16 characters or more) and store it somewhere else. Set it before you add any keys: changing it later makes the saved ones unreadable.

Stop the app first, so the database is not mid-write:

```sh
docker compose stop
docker run --rm -v playgiving_data:/data -v "$PWD":/backup busybox tar czf /backup/playgiving-$(date +%F).tgz -C /data .
docker compose start
```

To restore, stop the app, empty the volume, and unpack the archive into it:

```sh
docker compose stop
docker run --rm -v playgiving_data:/data -v "$PWD":/backup busybox sh -c 'rm -rf /data/* && tar xzf /backup/playgiving-2026-11-23.tgz -C /data && chown -R 1000:1000 /data'
docker compose start
```

### Bring over a party from `just start`

If you've been running the app with `just start`, its data is in the repository's `data/` folder, `secret.key` included. Copy it into the volume before you open the app, so the setup wizard doesn't run on an empty database. If your `.env` there sets `SECRET_KEY`, set the same one in `deploy/homelab/.env`.

```sh
docker compose stop
docker run --rm -v playgiving_data:/data -v /path/to/playgiving/data:/from busybox sh -c 'rm -rf /data/* && cp -a /from/. /data/ && chown -R 1000:1000 /data'
docker compose start
```

The containers run as user `1000`, so the files must belong to it. To keep the data in a folder you can see instead of a Docker volume, replace `data:/data` in `compose.yaml` with a path such as `./data:/data`, then run `sudo chown -R 1000:1000 ./data`.
