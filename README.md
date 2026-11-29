<p align="center">
  <img src="apps/web/public/party-hq.svg" alt="The PartyHQ logo: a TV showing color bars" width="140"><br>
  <img src="https://img.shields.io/badge/Community_Edition-7b4bd6?style=for-the-badge" alt="Community Edition">
</p>

<h1 align="center">PartyHQ - Community Edition</h1>

PartyHQ CE runs a game night for family and friends. Teams play real mini-games in the room, the TV shows the rules, the timer, and the leaderboard, and everyone's phone sends reactions and celebrations to the big screen. PartyHQ keeps the score, so the host can enjoy the party.

- **The TV** shows each game, the clock, the results, and the podium. The TV itself runs nothing: a device shows the TV screen on it, either a laptop plugged into the TV (HDMI) or a phone or tablet casting to it (Chromecast, AirPlay, or screen mirroring).
- **The host** runs the show from a phone: pick a game, start it, tap teams as they finish, save the places.
- **Guests** join on their phones with a room name, a username, and a PIN, and get their own cartoon character.

<p align="center">
  <img src="docs/screenshots/tv-lobby.webp" alt="The TV lobby: teams, standings, and guests' reactions popping up" width="49%">
  <img src="docs/screenshots/tv-race.webp" alt="A game running on the TV, with the timer and each team's players" width="49%">
</p>

> **Don't want to run a server?** [partyhq.tv](https://partyhq.tv) is the hosted version, run by the team behind PartyHQ CE. Sign up, make a room, and start playing, with nothing to install or keep updated. It's a paid service; this Community Edition stays free and open source.

## Run it with Docker (recommended)

You need Docker with the Compose plugin (v2.24 or later). The image has everything PartyHQ CE uses, including ffmpeg and yt-dlp for videos and songs, and keeps the database and uploads in a Docker volume.

```sh
git clone https://github.com/sutro-cloud/partyhq-ce.git partyhq-ce
cd partyhq-ce/deploy/homelab
docker compose up -d
```

Without the repository, one command does the same:

```sh
docker run -d --name partyhq --restart unless-stopped -p 8022:3000 -v partyhq_data:/data ghcr.io/sutro-cloud/partyhq-ce:latest
```

Open `http://<this machine's address>:8022`. A fresh install sends you to the setup wizard, which makes your admin account and asks for your AI keys (optional). Then make a room and start playing. Phones and the device that shows the TV screen open the same address, on the same Wi-Fi.

[docs/homelab.md](docs/homelab.md) covers the settings, keeping the data in a NAS folder (`PUID` and `PGID`), HTTPS with a reverse proxy or a Cloudflare Tunnel, updates, and backups.

## Run it from the source code

You need Node.js 22.12 or later. The bootstrap script installs the rest (pnpm and [just](https://just.systems)). Data lives in SQLite, so there is no database server.

```sh
./scripts/bootstrap.sh   # installs packages and writes .env; safe to run again
just start               # builds the app and serves it on one port (8022)
```

Open `http://localhost:8022`, and from phones and the TV device, the address that `just start` prints, such as `http://192.168.1.23:8022`.

For development, `just dev` starts the server and Vite with hot reload (open `http://localhost:5173`). Run `just` to list every recipe.

## Your first party

1. **Set up.** Open `/admin`. The setup wizard asks for a display name, a username, and a password, then your OpenAI and Gemini keys. Whoever opens a fresh install first becomes its admin, so do this before you share the address.
2. **Make a room.** Click **New room** and pick a room name and a host PIN. You are the host in every room you make. To look around first, click **Try a demo room**: it makes a room named `demo` with three teams of made-up players and ten games from the library, lineups already picked, and every PIN set to `1234`.
3. **Open the host remote.** Click **Open the Game Room** on the room's page, or log in on your phone with the room name, your username, and the PIN. The **Host** tab has the **Remote**, **Players**, **Teams**, **Games**, and **Settings**.
4. **Set up the party.** Add players, put them on teams, and add games (or pick them from the **Library**). Set the title, the prize, and the points in **Settings**.
5. **Put it on the TV.** Pick the device that will show the TV screen:
	- **A laptop plugged into the TV** (best): click **Open the TV** on the room's page, or open `/tv` in its browser and log in, then make the window full screen on the TV.
	- **A phone or tablet casting to the TV**: open `/tv` on it, log in, and cast or mirror its screen (Chromecast, AirPlay, or the phone's screen mirroring). Turn the device sideways and keep it awake and plugged in, since it drives the TV for the whole party.

	Then click **Tap to start the show**, which turns on sound and full screen. Use a different device for the host remote.
6. **Invite guests.** Click **Copy invite** and send it. Guests log in with the room name and the username and PIN you gave them.
7. **Play.** On the **Remote**: pick a game, **Start the game**, tap each team as it finishes, then **Save results**. At the end, tap **Podium**.

[docs/party-guide.md](docs/party-guide.md) covers every game type, songs and videos, languages, themes, reactions, super celebrations, and tiebreakers.

## Screenshots

**On the TV:** a game's rules and how-to video, the results, the podium, and a super celebration video.

<p align="center">
  <img src="docs/screenshots/tv-game-rules.webp" alt="A game's rules and how-to video on the TV" width="32%">
  <img src="docs/screenshots/tv-results.webp" alt="The results and standings after a game" width="32%">
  <img src="docs/screenshots/tv-podium.webp" alt="The podium with the winning team and party photos" width="32%">
</p>
<p align="center">
  <img src="docs/screenshots/tv-celebration.webp" alt="A super celebration: an AI video of two guests' characters" width="64%">
</p>

**On the phones:** a guest's Home with reactions and standings, who plays which game, the host remote, and a finished super celebration.

<p align="center">
  <img src="docs/screenshots/phone-home.webp" alt="A guest's Home tab with reactions and standings" width="24%">
  <img src="docs/screenshots/phone-who-plays.webp" alt="The Who plays grid of games and players" width="24%">
  <img src="docs/screenshots/phone-host-remote.webp" alt="The host remote running a game" width="24%">
  <img src="docs/screenshots/phone-celebration.webp" alt="A guest's super celebration, ready to send to the TV" width="24%">
</p>

**The admin portal**, where you make rooms and add AI keys:

<p align="center">
  <img src="docs/screenshots/admin-portal.webp" alt="The admin portal's rooms page" width="80%">
</p>

## The admin portal

The admin portal at `/admin` is where you make and manage rooms and add AI keys. It is part of the same server, and it always wears PartyHQ CE's own look; each room's theme applies only inside that room. Guests never need it.

- **Rooms.** Make, rename, and delete rooms, change the host PIN, copy the invite, and open the TV or the game room (as its host) already signed in. The host's **Settings** page links back to the portal.
- **AI keys** (`/admin/ai`). Your keys power every room you make. They are stored encrypted, and the page shows only their last 4 characters. A new key works right away.

	| Key | Turns on |
	| --- | --- |
	| OpenAI | AI avatars and reaction faces, custom themes, translations, and the TV reading random actions aloud |
	| Gemini | Super celebration videos (billed to the key: about $0.42 per 6-second video) |

	Without keys, those features stay off and the rest of the game works. The host's **Settings** page lists what is off and how to turn it on.
- **Models.** Each feature has a default model. Type another model name to try it; clear the box to go back to the default.
- **Server settings.** A read-only view of what `.env` turns on (custom domain, trusted proxies, multiple admins, Secure cookies, and where the encryption key comes from).

Only the first account can sign in, unless `ALLOW_MULTIPLE_ADMINS=true`: then the sign-in page also has **Create account**, and each admin has their own rooms and keys.

From the server:

| Command | What it does |
| --- | --- |
| `just set-password <username>` | Sets a new admin password and signs that account out everywhere. |
| `just assign-room <room> <username>` | Gives a room to another admin account. |
| `just seed <room>` | Loads teams, players, and games from `seed/party.json` (safe to rerun). |

## Configuration

Settings live in `.env` at the repository root. All are optional. Values in `.env.production` override `.env` for `just start` only, for example `SECURE_COOKIES=true` when the app is served over https. The admin account, AI keys, and models are not settings: they live in the database.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8022` | The port for the game, the admin portal, and the API. |
| `HOST` | `0.0.0.0` | The interface to listen on. `0.0.0.0` lets phones and the TV connect. |
| `CUSTOM_DOMAIN` | empty | The address people open on a domain, such as `party.example.com` (https is assumed). Leave it empty on the Wi-Fi. |
| `SECURE_COOKIES` | `false` | Sends login cookies only over https. Turn it on only when everyone uses an `https://` address. |
| `TRUST_PROXY` | empty | Your reverse proxy's address (or a comma-separated list or range), so login limits count each guest instead of the proxy. |
| `DATA_DIR` | `./data` | The database, its secret key, and uploads. |
| `SECRET_KEY` | empty | Encrypts the AI keys and the party Wi-Fi (16+ characters). Empty, the server makes `DATA_DIR/secret.key`. Setting it later is safe: the next start re-encrypts everything and deletes the file. Losing it means typing the keys and Wi-Fi in again. |
| `ALLOW_MULTIPLE_ADMINS` | `false` | Lets more people make admin accounts. |
| `AVATAR_PROMPT` | built in | Replaces the art direction sent with each photo. |
| `VIDEO_CONCURRENCY` | `3` | How many super celebration videos are made at once, across all rooms. |

Older versions read `PLAY_URL`, the AI keys and models, and the Google and admin-site settings. The server ignores them; `just env` moves `PLAY_URL` into `CUSTOM_DOMAIN` and lists the rest as no longer read.

## Data and backups

Everything is in `DATA_DIR`: the database, `secret.key`, and the uploaded photos, avatars, videos, and songs. To back up, stop the server and copy the folder. Keep `secret.key` with it (or keep `SECRET_KEY` somewhere safe), or the AI keys and Wi-Fi can't be read. `just reset-data` deletes everything and starts over.

## Limits

Each room is built and tested for a known party size, and the server refuses anything past these limits (defined in `packages/shared/src`).

| What | Limit |
| --- | --- |
| Players in a room, host included | 50 |
| Players on a team | 10 |
| Games in a room | 40 |
| Materials on a game | 20 |
| Words in a Guess the word game | 100 |
| Actions or throw-off words in a Random action game | 20 each |
| Party photos in a room | 300 |
| Super celebrations in a room / per player | 200 / 10 |

## Development

| Package | Contents |
| --- | --- |
| `packages/shared` | What the server and web app share: schemas, the HTTP route tables, the live show state machine, scoring, and AI defaults. |
| `packages/db` | The SQLite schema, migrations, and hashing helpers. |
| `apps/server` | The Fastify server: the game API, the admin portal API (`src/portal/`), live updates, uploads, and the AI clients. It serves the built web app. |
| `apps/web` | The React app: the TV, the player pages, the host pages (`src/pages/host/`), and the admin portal (`src/pages/portal/`). |

| Command | What it does |
| --- | --- |
| `just dev` | A terminal dashboard ([mprocs](https://github.com/pvolok/mprocs)) running the server and Vite, with logs in `logs/`. `j`/`k` select, `r` restarts, `Ctrl+c` then `e` quits. |
| `just test` | Runs every test suite. |
| `just typecheck` | Type-checks every package. |
| `just release v1.2` | Builds the Docker image from the current commit, pushes it to `ghcr.io/sutro-cloud/partyhq-ce` as `v1.2` and `latest`, and tags the commit. Needs a clean tree that is pushed, and `docker login ghcr.io` with a token that has `write:packages`. `PLATFORMS=linux/amd64,linux/arm64` builds for both. |
| `pnpm db:generate` | Makes a migration after you change `packages/db/src/schema.ts`. |
| `just translate-library` | Translates new or edited library games (uses the first admin's OpenAI key). |

**Library games** are JSON files in `apps/server/game-templates/`, one per game. Copy one, rename it (the file name is the game's id), edit it in English, and run `just translate-library`. `pnpm test` checks every file and fails while a translation is out of date.

Read [docs/architecture.md](docs/architecture.md) for how the pieces fit together.

## Working on the code

[AGENTS.md](AGENTS.md) has the rules every change follows, for people and AI agents alike. Work is done when `just check` passes: it checks the format, lint, types, unused code, and tests. `just fix` formats everything and applies the safe lint fixes.

| Doc | What it covers |
| --- | --- |
| [docs/coding-standards.md](docs/coding-standards.md) | The gate, package boundaries, the route contract, types, errors, the server, and tests. |
| [docs/design-system.md](docs/design-system.md) | Every UI token, component, surface, and look, as the code has them. |
| [docs/design-guidelines.md](docs/design-guidelines.md) | The rules for building a screen, the ship checklist, and where the code breaks them today. |
| [docs/i18n.md](docs/i18n.md) | Languages, catalogs, and translated content. |

## License

PartyHQ CE is open source under the [MIT License](LICENSE): use it, change it, and share it freely, as long as you keep the copyright and license notice.

It bundles a few third-party pieces under their own licenses: the Fredoka and Lilita One fonts ([SIL Open Font License 1.1](https://openfontlicense.org)), the emoji data from [Emojibase](https://emojibase.dev) (MIT, `apps/web/public/emojibase/LICENSE`), and, through `sharp`, the libvips image library (LGPL-3.0). The npm dependencies are under MIT, ISC, BSD, Apache-2.0, BlueOak, and MPL-2.0 licenses.
