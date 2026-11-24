# Run it on a homelab server with Docker Compose

This runs the whole app on one always-on machine: the game that phones and the TV open, and the admin site where hosts sign in with Google to make rooms. Everything is in `deploy/homelab/`.

| Container | What it is | Port |
| --- | --- | --- |
| `game` | The game server. It serves the web app, the API, and live updates. | `3000` (`GAME_PORT`) |
| `admin` | The admin site and its API. | `3100` (`ADMIN_PORT`) |
| `tunnel` | Optional. A Cloudflare Tunnel for public HTTPS with no open ports. | none |

Both app containers run the same image, built from the repository's `Dockerfile`. They share one Docker volume, `playgiving_data`, which holds the SQLite database and every upload. The image includes ffmpeg and the latest yt-dlp, for Instagram videos and YouTube songs.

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

2. Fill in `.env`:
	- `PLAY_URL` and `ADMIN_SERVICE_URL`. See [Choose your addresses](#choose-your-addresses).
	- `ADMIN_ALLOWED_EMAILS`, if you want to limit who may make an account on the admin site, for example to just your email. Empty lets anyone in, which on a public address means anyone can spend your AI key and fill your disk.
	- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, for Google sign-in. See [google-oauth.md](google-oauth.md). Without them, hosts make an email-and-password account on the sign-in page instead.
	- `OPENAI_API_KEY`, if you want AI avatars, custom themes, and the TV's voice.

3. Build and start.

	```sh
	docker compose up -d --build
	docker compose ps        # both should say "healthy" within a minute
	docker compose logs -f   # Ctrl+C to stop following
	```

	The game migrates the database on every start. The admin site waits for it, so it always starts second.

4. Open the admin site, make your account with Google or **Create account**, and make your first room on **New room**.

	If you copied a database from before the admin site existed, its rooms have no owner yet. Give one to your account so it shows up in your list:

	```sh
	docker compose exec admin ./node_modules/.bin/tsx src/assignRoom.ts rc2026 you@gmail.com
	```

## Choose your addresses

Phones and the TV can use plain `http://` on your Wi-Fi, and so can email-and-password sign-in. Google sign-in can't: Google only sends people back to `https://` addresses on a real domain, or to `http://localhost`. Pick one of these. With password accounts only, option A's plain LAN address works for the admin site too (`ADMIN_SERVICE_URL=http://192.168.1.20:3100`), and you can skip the SSH tunnel.

### A. LAN only, no domain

The game is on your network. You reach the admin site through an SSH tunnel, so your browser sees it as `localhost`.

```sh
PLAY_URL=http://192.168.1.20:3000          # this server's LAN address
ADMIN_SERVICE_URL=http://localhost:3100
```

Add `http://localhost:3100/api/auth/google/callback` to the OAuth client's redirect URIs. Then, from your laptop:

```sh
ssh -L 3100:localhost:3100 you@192.168.1.20
```

Open `http://localhost:3100` while the SSH session is open. Opening a room from the admin site sends you to `PLAY_URL`, which works from anywhere on the Wi-Fi.

### B. Your own reverse proxy

If the homelab already runs Caddy, Traefik, or Nginx Proxy Manager with a domain, point two hostnames at the two ports. The game uses WebSockets on `/socket.io/`, so the proxy must pass them through. Caddy and Traefik do this by default; in Nginx Proxy Manager, turn on **Websockets Support**.

```
# Caddyfile
play.example.com {
	reverse_proxy 192.168.1.20:3000
}
admin.example.com {
	reverse_proxy 192.168.1.20:3100
}
```

```sh
PLAY_URL=https://play.example.com
ADMIN_SERVICE_URL=https://admin.example.com
SECURE_COOKIES=true
```

`SECURE_COOKIES=true` keeps the game's login cookie off plain http. Leave it out if guests will also use the LAN address (`http://192.168.1.20:3000`): with it on, logins there don't stick.

Uploads (videos up to 800 MB) go through the proxy. If it caps request bodies, as Nginx does at 1 MB by default, raise the cap for `play.example.com`.

### C. Cloudflare Tunnel

This is what the cloud plan uses too. Cloudflare serves HTTPS on your domain and reaches the server through an outbound connection, so you open no ports on your router. The domain's DNS must be on Cloudflare.

1. In the Cloudflare dashboard, open **Zero Trust → Networks → Tunnels**, and click **Create a tunnel**. Choose **Cloudflared**, name it, and copy the token from the install command (the long string after `--token`).
2. Put it in `.env` as `CLOUDFLARE_TUNNEL_TOKEN`.
3. In the tunnel's **Public hostnames**, add:
	- `play.example.com` to service `http://game:3000`
	- `admin.example.com` to service `http://admin:3100`
4. Set `PLAY_URL=https://play.example.com`, `ADMIN_SERVICE_URL=https://admin.example.com`, and `SECURE_COOKIES=true`, then start with the tunnel:

	```sh
	docker compose --profile tunnel up -d
	```

Cloudflare's free plan caps uploads at 100 MB a request, so larger videos must be uploaded from the LAN address instead. That address is plain http, so logging in there needs `SECURE_COOKIES` off; turn it off for the upload, or keep videos under 100 MB.

Behind a proxy or a tunnel, the game sees every request coming from the proxy. Its limit of 10 login attempts a minute per address then applies to everyone together. That's fine for a family party. Fixing it is on the launch plan ([public-launch-plan.md](public-launch-plan.md)).

## Day to day

| Task | Command (from `deploy/homelab/`) |
| --- | --- |
| Update to the latest code | `git pull && docker compose up -d --build` |
| Restart | `docker compose restart` |
| Stop | `docker compose stop` (the data stays) |
| Follow the logs | `docker compose logs -f game admin` |
| Load a party file | `docker compose cp ../../seed/party.json game:/tmp/party.json && docker compose exec game ./node_modules/.bin/tsx src/seed.ts /tmp/party.json` |
| Give a room to an account | `docker compose exec admin ./node_modules/.bin/tsx src/assignRoom.ts <room> <email>` |
| Reset a forgotten admin password | `(read -rsp 'New password: ' NEW_PASSWORD && export NEW_PASSWORD && echo && docker compose exec -e NEW_PASSWORD admin ./node_modules/.bin/tsx src/setPassword.ts <email>)` |

## Back up and restore

Everything lives in the `playgiving_data` volume. Stop the app first, so the database is not mid-write:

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

If you've been running the app with `just start`, its data is in the repository's `data/` folder. Copy it into the volume before you sign in anywhere:

```sh
docker compose stop
docker run --rm -v playgiving_data:/data -v /path/to/playgiving/data:/from busybox sh -c 'rm -rf /data/* && cp -a /from/. /data/ && chown -R 1000:1000 /data'
docker compose start
```

The containers run as user `1000`, so the files must belong to it. To keep the data in a folder you can see instead of a Docker volume, replace `data:/data` in `compose.yaml` with a path such as `./data:/data`, then run `sudo chown -R 1000:1000 ./data`.
