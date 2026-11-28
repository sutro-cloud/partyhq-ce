# Party HQ

Party HQ is a party game show for Thanksgiving team mini-games. Guests open it on their phones, the host runs it from a phone, and a TV shows the big screen. Teams earn points for how they place in each mini game, and the team with the most points at the end wins the prize.

## What you need

- Node.js 22.12 or later.
- Optional: an OpenAI API key, for AI avatars and reaction faces, custom themes, translations, and the TV's voice, and a Google Gemini API key, for super celebration videos. You add them in the app's admin portal, not in a file. Without keys the game still works, and you can upload finished avatar images by hand.

The bootstrap script installs or offers to install the rest: pnpm 10 and [just](https://just.systems). Docker is optional. Party HQ stores its data in SQLite, so it needs no database server.

## Set it up

1. Run the bootstrap script.

	```sh
	./scripts/bootstrap.sh
	```

	It checks Node.js, offers to install pnpm and just when they are missing, and installs the packages. Then it asks for a port and writes it to `.env`. If another program already uses port 3000, it suggests a free port.

	The script is safe to run again. It keeps the answers in your existing `.env`. Run `just env` to answer the questions again, or pass `--yes` to accept every default without questions.

2. Start the dev dashboard, or run the app the way you will at the party.

	```sh
	just dev     # the dashboard, with hot reload
	just start   # build the web app and serve everything from one port
	```

	`just start` prints the addresses that phones and the TV can open, such as `http://192.168.1.23:3000`. Every device must be on the same Wi-Fi as the computer that runs the server.

3. Set up the admin portal: open `http://localhost:5173/admin` with `just dev`, or `http://localhost:3000/admin` with `just start`. On a fresh install every page sends you there. A setup wizard makes your admin account and asks for your AI keys. Then click **New room**. See [The admin portal](#the-admin-portal).

Run `just` with no arguments to list every recipe.

To run it on an always-on server at home with Docker Compose, follow [docs/homelab.md](docs/homelab.md).

## Your first party

The game is one website. You manage rooms and AI keys in the admin portal at `/admin`, and everyone plays on the rest of the site.

| Page | With `just dev` | With `just start` | With a domain |
| --- | --- | --- | --- |
| Admin portal, for you | `http://localhost:5173/admin` | `http://localhost:3000/admin` | `/admin` on your `CUSTOM_DOMAIN` |
| The game, for everyone | `http://localhost:5173` | `http://localhost:3000` | your `CUSTOM_DOMAIN` |

1. **Set up the admin portal.** Open `/admin`. On a fresh install, every page sends you there. The setup wizard asks for your display name, a username, and a password, then for your OpenAI and Gemini keys. The keys are optional, and you can add them later under **AI keys**. Whoever opens a fresh install first becomes its admin, so do this before you share the address.
2. **Make a room.** Click **New room**, then pick a room name and a PIN for this room. Your display name and username are the host in every room you make. The room's page opens.
3. **Open the host remote.** On the room's page, click **Host remote**. The game opens signed in as you. Its **Host** tab has the **Remote** you run the show from, plus **Players**, **Teams**, **Games**, and **Settings**. To use your phone instead, open the game and log in with the room name, your username, and the room's PIN.
4. **Set up the party.** In **Players**, add each guest with a name, a username, and a PIN. In **Teams**, put them on teams. In **Games**, add the mini games, or tap **Library** to pick ready-made ones. In **Settings**, set the title, the prize, and the points. To load all of it from a file instead, see [Before guests arrive](#before-guests-arrive).
5. **Put the show on the TV.** On the computer connected to the TV, click **Open the TV** on the room's page, or open `/tv` and log in with any account in the room, such as yours. Click **Tap to start the show**.
6. **Invite the guests.** Click **Copy invite** on the room's page and send it. Guests open the game on their phones and log in with the room name and the username and PIN you gave them. They can make their own character from a selfie.
7. **Play.** On the **Remote**, pick a game, tap **Start the game**, tap each team as it finishes, then **Results** and **Save results**. At the end, tap **Podium**. [During the party](#during-the-party) explains every game type.

## The admin portal

The admin portal, at `/admin`, is where you sign in, make rooms, and add the AI keys. It runs in the same server as the game, so there is nothing else to start.

The first time anyone opens a fresh install, every page goes to `/admin`, where a setup wizard makes the admin account: a display name, a username, and a password typed twice, then the AI keys. Whoever gets there first becomes the admin. After that, `/admin` shows a sign-in page for your username and password. The game's login page links to it. Guests never need the portal: they sign in to the game with the room name, a username, and a PIN.

Your display name and username are your host player in every room you make. Guests see the display name on the TV, and you sign in to the game with the room name, your username, and the room's PIN. The username can't change. Each room is a separate party with its own players, teams, games, scores, and theme. From a room's page, **Open the TV** and **Host remote** open the game in a new tab, already signed in as the room's host. The page also shows the line to send guests, renames the room, changes the host's PIN, and deletes the room with everything in it.

### AI keys

**AI keys** (`/admin/ai`) holds your OpenAI key and your Gemini key, and every room you make uses them. The OpenAI key draws avatars, reaction faces, and custom themes, reads random action aloud on the TV, and translates your games. The Gemini key films super celebrations. The keys are stored encrypted in the database, and the page shows only their last 4 characters. A new key works right away in every room you own. **Remove** takes a key away and turns its features off.

At the bottom, **Server settings** shows, read-only, what the server's `.env` turns on: `CUSTOM_DOMAIN`, `TRUST_PROXY`, `ALLOW_MULTIPLE_ADMINS`, `SECURE_COOKIES`, and whether the encryption key comes from `SECRET_KEY` or from `secret.key` in the data folder. It never shows the key itself. Changing them means editing `.env` and restarting the server.

Under **Models**, each AI feature names the model it asks for. The defaults are what the app was built and tested with (`AI_MODEL_DEFAULTS` in `packages/shared/src/ai.ts`). To try another, type its exact name; clear the box to go back to the default.

Without keys, the game still works, with those features off. The host's **Settings** page lists the features that are off and how to turn them on, and your rooms page in the portal shows a banner until you add a key.

### More than one admin

With `ALLOW_MULTIPLE_ADMINS=true` in `.env`, the sign-in page also has a **Create account** tab, so other people can make their own admin accounts. Each admin has their own rooms and their own AI keys. On an address the internet can reach, that means anyone can make an account and fill your disk, so leave it off unless you mean that.

### From the server

If someone forgets their password, run `just set-password <username>`. It asks for the new password twice, without showing it, and signs that account out everywhere.

`just assign-room <room> <username>` gives a room to an admin account, so it shows up in their portal and uses their AI keys. If the room has a host player with that username, the player becomes theirs, and **Open the TV** signs in as it. The first admin account takes every room without an owner on its own, so you need this only to move a room to another admin, or for a room whose owner is gone.

### Upgrading from the separate admin site

Older versions ran the admin site as a second service, with Google or email sign-in. On the first start after the upgrade, accounts that have a username and a password keep them; sign in with the username. Accounts without both are removed, their rooms lose their owner, and every admin signs in again. If no account is left, the setup wizard runs, and the new account takes every room. AI keys in `.env` are no longer read: the server says so at start, and you add them under **AI keys**. [Configuration](#configuration) lists the other settings `.env` no longer needs.

## Use the dev dashboard

`just dev` opens a terminal dashboard built on [mprocs](https://github.com/pvolok/mprocs). The left side lists the services and whether each one is up. The right side shows the logs of the selected service.

| Pane | What it runs |
| --- | --- |
| `server` | The API with `tsx watch`. It restarts when you save a server file. |
| `web` | The Vite dev server. Open its address on your computer or phone. The admin portal is at `/admin` there. |
| `containers` | The services in `compose.yaml`, if that file exists. Their logs stream into the pane. |
| `tests` | The test suites in watch mode. It does not start on its own. Select it and press `s`. |

The keys work while the process list has focus, except `Ctrl+c`, which opens the quit menu from anywhere. To stop a single service, select it and press `x`.

| Key | Action |
| --- | --- |
| `j`, `k` | Select the next or the previous service. |
| `r` | Restart the selected service. |
| `x` | Stop the selected service. |
| `s` | Start the selected service. |
| `Ctrl+a` | Move focus between the list and the logs, so you can type into a service. |
| `z` | Zoom the logs to the full window. |
| `Ctrl+c` or `q` | Open the quit menu. Press `e` to stop every service and exit, or `Esc` to stay. Don't press `d`: it hides the dashboard but leaves the services running in the background, holding their ports. |

The dashboard also writes each service's output to `logs/<service>.log` and clears those files on every start.

### Add a container

Party HQ needs no containers today. To run one next to the app, such as a database for a new feature, create `compose.yaml` at the repository root.

```yaml
services:
  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
```

The `containers` pane runs `docker compose up` for that file on the next `just dev`, or right away when you select the pane and press `r`. Stopping the pane or quitting the dashboard stops the containers without removing them, so their data is still there on the next start.

## Run the party

### Before guests arrive

To skip typing everyone in by hand, list your teams, players, and games in `seed/party.json` and run `just seed <room>` while the app is running, for a room you made in the admin portal. It signs in as that room's host and fills it. Each player can be a name, which becomes a username such as `aunt.jo` with the file's default `pin`, or an object with its own `username` and `pin`. To put yourself on a team, list an object with your username as its `username`, and the seed renames your host player to that name. A game can list its lineup as `players`, by username; without it, everyone plays. The games end up in the file's order. The command creates what is missing and updates the rest, so it is safe to run again: it finds games by name, players by username, and teams by name or, after you rename a team in the file, by the players on it. A rerun keeps existing PINs unless the file gives that player one, so nobody gets logged out.

1. Make a room in the admin portal. Then tap **Host remote** there, or on your phone open the game's address and log in with the room name, your username, and the room's PIN, and go to **Host**.
2. In **Players**, add each guest with a name, a username, and a PIN. Upload a photo, then tap **Generate avatar with AI** (it needs an OpenAI key in the admin portal). OpenAI draws an animated GIF of the person as a cartoon character, which takes 10 to 60 seconds, and the card updates when it is ready. The first avatar you generate becomes the style reference: every later avatar copies its look, so the whole cast matches. To pick a different look, open a player whose avatar you like and tap **Use this style for everyone**. If you made the avatar somewhere else, use **Upload a finished avatar** instead. Animated GIFs work there too. Guests can also do this themselves: on their phone, they tap their own picture or **Make your character**, take a selfie, and generate their avatar. Guests can change only their own character, and only the host can change the shared style.
3. In **Teams**, create the teams. Drag players onto teams, or tap **Shuffle evenly**, which asks first because it replaces the teams you have. The search box shows only the teams whose names match; drag and drop is off while it's in use.
4. In **Games**, add each mini game. To start from a ready-made one, tap **Library**: search it, filter by type or tag, and tap **Add to this room**. That copies the game into your room, rules, words, and video link included, and you can change anything after. To make your own from scratch, tap **+ Game**. Give it a **Badge**: a 🏆 to start with, one of the quick picks, or any emoji from **More emoji**, which searches the full set. The badge marks the game on every screen and on the leaderboard next to each team that wins it. Pick its type: a **Countdown** that ends at zero, a **Stopwatch** that counts up to a time limit, **Guess the word**, where teams take turns guessing words from a pool you type in, one per line, or **Round robin**, where every team plays every other team two at a time. For a round robin the editor shows an animation of the schedule with the teams actually playing. A **Hot potato** game is everybody at once, needs a song, and its time is the longest the music plays before it stops at random. A **Random action** game is also everybody at once, with no clock: instead of a time, list its actions, one per line. Under them, **Throw-off words** is an optional second list, such as sound-alikes (MONKEY! for TURKEY!), that the main button never picks. For every other type, **Teams play** sets whether all teams play **All at once** against one clock or **One at a time**, each with its own clock. Guess the word starts out one at a time; the others start out all at once. Played one at a time, a countdown or stopwatch game gives each team a turn: tap **Start {team}'s turn**, then **Finished!** when they are done, and the fastest time takes 1st. Guess the word played all at once shows one word on the TV after the 3, 2, 1; tap each team as it guesses. Under **Places**, keep **First to finish wins**, or pick **First to finish loses** for games where you track who drops out first. Give it instructions, a duration, an animation style, an optional video, and an optional song. A song is an uploaded file or a YouTube link. For a YouTube link the server downloads the audio with yt-dlp in a few seconds and the TV plays that, so YouTube's player never gets in the way; until the download is ready, or if YouTube refuses it, the song plays in a small YouTube player in the TV's corner, and the editor says which. A game without its own song plays the **Default song** from **Settings**, and **No music** turns music off for that game, default included. **Settings** also has a **Podium song** for the final podium; with none set, the podium plays no music. The song loops on the TV while the game runs. The video can be a YouTube link, an Instagram post or reel link, or an uploaded file, and the remote can play, pause, skip, and full-screen all of them. For an Instagram link, the server downloads the video in a few seconds so the remote can control it; until then, or if the post is private or needs a login, it plays as an embedded Instagram post that you start by clicking play on the TV, and the game's editor says why with a **Try again** button. Downloads use [yt-dlp](https://github.com/yt-dlp/yt-dlp), which `just bootstrap` installs into `.tools/` and updates on every run. List what each game needs under **Materials** (mark **One for each team** for things every team gets), and check items off as you get them ready: the Games list shows **Materials 2/5** until everything is ready, then **Materials ready**. A game with nothing listed shows neither. Library games come with their materials, in every language: each host reads them in their own language, so they can be checked off but not renamed or removed. **Customize** turns them into your own items, in the language you read, which you can then change. Set **Players per team** to how many players each team sends (or **All players**). Library games come with one. **Player summary** on the Games list shows every player with a badge for each game they're in; tap one to see the game's name. Then **Pick players** on the Games list picks those players at random for every game not played yet, after asking: players who have played the fewest games go first. Completed games, the game on the TV, and games with no number keep the players they have.
5. In **Settings**, set the event title, the prize, and the points for each place. The default is 10, 6, 3, and 1 points for 1st to 4th place.

   Under **Language**, pick the **Room language**: the TV speaks it, phones start in it, and you write your games in it. Party HQ speaks English, Spanish, German, French, Portuguese, Japanese, Mandarin Chinese, Hindi, Arabic, and Russian. Under **Translate Game Content Into**, pick the languages your guests read: after you save a game or the settings, the server translates game names, instructions, and the party's title, prize, and join message into them with OpenAI, using the key and translation model in the admin portal. Game words, actions, and throw-off words stay as you wrote them, so everyone shouts the same word. A progress bar shows the translating, and each game's editor shows its translations: tap **Edit** to fix one by hand (or **Write it yourself** before the AI gets to it). Your fixes stay even when you change the game later, until you tap **Regenerate translations**, which warns before replacing them. Random action's voice reads the actions in the room's language. Guests change their own phone's language from the gear beside their name on **Home** (**My settings**), or on the login page. The TV stays in the room's language, except that on the lobby, a game's details, and the tour, the remote's **Language on the TV** shows that screen in another language for guests who speak it; the TV goes back to the room's language as soon as it moves to another screen.

### Themes

In **Settings → Theme**, pick how every screen looks. The change shows up right away on the TV and every phone. The login screen keeps the default Thanksgiving look, because it doesn't know the room until someone logs in.

- **Thanksgiving**: a golden-hour sunset sky with falling leaves, and the angry turkey.
- **Christmas**: a snowy winter night, and a mean Santa holding a candy cane like a club.
- **Custom**: describe a theme in a sentence, such as "a spooky Halloween night with a grumpy vampire pumpkin", and tap **Generate custom theme**. The AI draws a mascot in about a minute, the colours are picked from the mascot, and the theme switches on by itself. Each new custom theme replaces the previous one and costs one AI call. **Clear custom theme** deletes it (after asking), and a room wearing it goes back to Thanksgiving. Custom themes need an OpenAI key in the admin portal.

Themes change the sky, the mascot, the title colours, and the accent colours. Red danger buttons and green go buttons stay the same in every theme.

When a guest adds the app to their phone's home screen, the icon is the room's mascot on its sky (the turkey, the grumpy Santa, or a custom theme's mascot), and the name is the party's title. The server draws a custom theme's icons from its mascot on first request (`/uploads/icon/<kind>/…`), and serves each room its own web manifest (`/api/app/manifest.webmanifest`), so a phone can keep two rooms side by side. Phones save the icon when it's added: an iPhone keeps it even if the theme changes later, while Android may pick up the new one on its own.

### During the party

1. On the computer connected to the TV, open `/tv` on the server address (or tap **Open the TV screen** at the top of the host remote, shown in the lobby while you pick a game), log in, and click **Tap to start the show**. The click lets the browser play sound and puts the page in full screen.
2. Guests open the server address on their phones and log in: the room first, then their username and PIN. The phone remembers the room for next time. Guests can change their own PIN from the gear beside their name on Home (**My settings → Change my PIN**), which asks for the current one first; if they forget it, the host sets a new one from **Players**. In **Settings**, **Pick your name at login** lets guests choose themselves from a list of the room's names instead of typing a username, and **Wi-Fi name** and **Wi-Fi password** show your Wi-Fi in the TV lobby with a QR code that joins it. To switch accounts on a phone, tap **Log out** at the end of the bottom bar; on the TV, it is in the corner of the start screen. On the **Games** tab, **Who plays** swaps the list for a grid: a row per game and a column per team, with the faces of each team's players in that game (or **All** when the whole team plays). Tap a game or a face to see its name. In both views, games still to play come first and the ones already played sit below an **Already played** divider; with more teams than fit, the grid scrolls sideways while the games stay in view.
3. From the host remote on your phone, pick a game. The TV shows its overview with the instructions and the video. If the instructions are too long to fit, they scroll slowly to the end, scroll back to the top, and start again. The video starts paused. Use **Video on the TV** on the remote to play or pause it, jump back or forward 10 seconds, and switch it between **Full screen** and the side panel.
4. To choose who plays, tap **Who's playing** and pick players team by team, or leave **Everyone plays** on. Only the chosen players appear in the game's animation, and their phones say they are up. You can also set this ahead of time in each game's editor.
5. Tap **Start the game**. Every screen counts down 3, 2, 1, the characters start their animation, the timer runs, and the song loops on the TV. A **countdown** game's timer counts down to zero; a **stopwatch** game's timer counts up to its time limit. **Pause** and **Resume** keep the time. **Finish** ends the game early.
   While it runs, tap a team on the remote the moment it finishes. Its finish time (pauses don't count) and the place it earns show on the TV, and tapping it again undoes it. Once every team has finished, the game moves to results by itself.
   In a **Guess the word** game, teams go one at a time. Tap **Draw a word**: it shows big on the TV for the team's clue-givers, while the guesser faces away, and the team's stopwatch starts. Phones never show the word, so the guesser can't peek, but your remote does. Tap **Guessed!** when they get it: their time is their checkpoint and the turn passes to the next team. **Re-draw word** swaps in a new word after you confirm, and the stopwatch keeps running. **Skip team**, or **Next team** once time is up, moves on without a time. After the last team, the game moves to results, fastest guess first.
   In **Hot potato**, the TV shows the game's own badge and name while the song plays, and asks **Who's still in?** when it stops. The song plays on the TV and stops on its own at a random moment (a third of the game's time to all of it), or when you tap **Stop the music now**. Tap everyone who is out (tap again to undo, until you resume), then **Resume the music**: it picks up where it stopped, and starts over if it ends. A team is out when all its players are; when one team is left, tap **See the results**. The last team standing takes 1st, then the team that went out most recently.
   In **Random action**, tap **Show an action** as often as you like: each tap puts an action from the list on the TV at random, and the same one can come up again. The TV reads each action out loud, so players can listen instead of watching the screen: the server makes a voice clip of every action with OpenAI when you save the game (the editor lets you hear them), and the music dips while it speaks. Without an OpenAI key, the TV reads them in the browser's own voice. To catch people who move too soon, tap **Throw-off word**: it puts a random word from the game's throw-off list on the TV, read out the same way, so nobody can tell it apart. Only your remote turns gold and says it was a throw-off, so you know anyone who moved is out. The button shows only when the game has throw-off words. Tap anyone who is out at any time (tap again to undo, until the next action). Teams go out and are placed the same way as in hot potato.
   In a **Round robin**, the matches run in order (with three teams: A vs B, B vs C, A vs C, and with more teams the order keeps anyone from playing three in a row). Tap **Start the match** to run its stopwatch, then tap the team that won; **No winner** (after you confirm) or running out of time moves on without a win. The TV shows the match, the schedule with each winner, and a table of wins. Most wins takes 1st; teams with the same number of wins are split by their total winning time, faster first.
   The TV cheers (a crowd yelling "yay!" with clapping, plus confetti) at the end of each moment: the last team to finish or a countdown running out, a stopwatch stopping at its limit or on **Finished!**, a round robin match won, a word guessed, and the last team standing in hot potato and random action.
6. When time is up, tap **Results**. If the game recorded checkpoints, the results screen shows each team's time under its name (or a round robin's wins, or when a team went out) so you can check the places before saving. If you tapped finishes, the places are already filled in from them: by default the first team to finish is 1st, and teams that never finished share the last place. Otherwise tap each team's place (1st, 2nd, 3rd…). Teams on the same place are tied and show as one group; places count the standard way, so after two teams tied for 1st the next team is 3rd, and the remote shows what each pick counts as and its points. **Everyone else: last place** places the rest at once. Tap **Save results**, and the TV reveals the ranking and the points. **Redo** lets you fix a mistake, and later the results button beside a game in **Pick a game** opens its places and points to change them, without touching the TV.
7. Repeat for each game. Saving results marks a game completed. To change that by hand, tap the circle or checkmark next to the game in the remote's list and confirm. Points come only from results, so this changes the checkmark and nothing else.
8. At the end, tap **Podium** and confirm to show the winner and the prize. The confirmation warns you if any game is not completed yet. Every player stands on their team's step and acts out the result: first place cheers, second flexes, and third sulks.

Teams level on points are split by count-back: the team with more 1st places ranks higher, then more 2nd places, and so on. Only teams level on that too share a place. To settle a tie with a game instead, open the remote's lobby: once any results are in, **Tied on points** lists each group of teams with the same points and how they are split. Tap **Play a tiebreaker**, pick any game in the room, then pick who plays from each tied team, and tap **Put it on the TV**. The game runs as usual, but only those players play, and the TV and phones mark it as a tiebreaker. Its places score no points and leave the game's own results alone. Instead they order the tied teams, ahead of count-back, for as long as those teams stay level on the same points. Standings, the podium, and the **Scores** tab say when a place was decided by a tiebreaker or by count-back. **Reset all scores** clears tiebreakers too.

To start a game's scoring over, open **Settings → Reset scores** and tap **Reset** next to it; the game loses its points and is marked not completed. **Reset all scores** wipes every game's results after you type RESET to confirm. Deleting a game also deletes its scores.

The **Scores** tab on every phone shows the same moods once the first game is scored, using each player's reaction faces, and a gold badge for every game a team won.

Throughout the show, guests can tap one of nine reactions on their phone (sad, crying, cheer, LOL, flex, taunt, dance, shook, or love), with an optional line to shout. Their character pops up on the TV with their own animated face for that reaction. If they are playing the current game, their character in the animation does it instead. Each phone waits 4 seconds between reactions and shows a countdown. To change the wait, set **Reaction cooldown** in **Settings**. A setting of 0 removes the wait.

**Super celebrations** are short AI videos of the party's characters. On their phone, a guest taps **Super celebration** on the Home tab, describes a scene ("surfing a giant wave of gravy while the crowd goes wild"), and picks one or two characters to star in it: themselves, anyone else at the party with a character, from any team, or both. Gemini Omni Flash films them celebrating for 6 seconds, in the avatars' own art style. It takes a few minutes, and the phone can leave the page meanwhile. At most `VIDEO_CONCURRENCY` videos (3 by default) are made at once across all rooms; later requests wait in line, and the phone shows how many are ahead. Each guest can have one request waiting or being made, and can cancel it while it waits. Once a video is made it is paid for, so it can't be stopped, only deleted when it's done. When it's ready, the guest watches it on their phone and taps **Send to the TV**: it takes over the whole TV with its own sound, the song goes quiet, and the TV goes back to the show when it ends. Videos sent at the same time play one after another. While one plays, the host remote shows a **Skip** button. If they get to be too much, **Pause super celebrations**, on the remote's lobby controls under **Show the podium**, takes whatever plays off the TV and holds new ones: guests can still make videos, and **Turn them back on** lets them send again. The button works only while super celebrations are on in Settings. From a game's detail screen to its results, the TV belongs to the game: showing the details or starting the game takes every video off the TV, and sending one is refused until the game is over. Turn the feature off with **Super celebrations** in **Settings**; it is on by default, and needs a Gemini key in the admin portal, on the account that owns the room. Every video is billed to that key: 6 seconds at 720p, about $0.42 at Google's published price.

Each guest's reaction faces are drawn from their avatar: after a new avatar finishes, the server draws all nine faces in the background, four at a time, which costs nine more AI calls per guest. The **Reaction faces** panel in a guest's editor shows which faces are ready, and its button draws any that are missing. Uploading a finished avatar by hand clears the old faces, so they never mismatch.

## Configuration

All settings live in `.env` at the repository root, or in `deploy/homelab/.env` with Docker Compose (start from that folder's `.env.example`). None are required. The admin account and the AI keys and models are not settings: you make them in the admin portal, and they live in the database.

To change a few settings only for `just start`, put them in `.env.production` next to `.env`. Production reads it first, so its values override `.env`, while `just dev` reads `.env` alone. For example, set `SECURE_COOKIES=true` there when the game is served at an `https://` address, and dev keeps working at the plain http Wi-Fi address. A value set in the shell overrides both files. The `just` scripts (`seed`, `assign-room`, `set-password`, `translate-library`) read `.env` alone, so keep `DATA_DIR` and `SECRET_KEY` the same in both.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | The HTTP port. The game, the admin portal, and the API all use it. |
| `HOST` | `0.0.0.0` | The interface to listen on. `0.0.0.0` lets other devices on the network connect. |
| `CUSTOM_DOMAIN` | empty | The address people open when the app runs on a domain: a bare domain such as `party.example.com` means `https://`, or give a full address. The server prints it as the address to open. In `just dev`, Vite also accepts its hostname, so it can sit behind a proxy on that domain. Leave it empty on the Wi-Fi. |
| `SECURE_COOKIES` | `false` | Marks the login cookies Secure, for the game and the admin portal, so browsers send them only over https. Turn it on only when everyone opens the app at an `https://` address; with it on, logins don't stick at a plain `http://` address such as the Wi-Fi one. |
| `TRUST_PROXY` | empty | The address of your reverse proxy (or several, comma-separated, or a range like `192.168.86.0/24`). Behind a proxy every request seems to come from the proxy, so all guests share one login limit (10 tries a minute); trusting its `X-Forwarded-For` header counts each guest on their own. Set only the proxy's address: whoever is trusted can claim any address. |
| `DATA_DIR` | `./data` | The folder for the SQLite database, its secret key, and uploaded files. |
| `SECRET_KEY` | empty | The secret that encrypts the AI keys and the party Wi-Fi in the database, 16 characters or more. Empty, the server makes a random key in `DATA_DIR/secret.key` on its first start. Set it to keep the key apart from a backup of `DATA_DIR`. Setting it on a server that already has `secret.key` is safe: the next start re-encrypts everything with `SECRET_KEY` and deletes the file. Changing or losing it loses the encrypted values: they read as unset, and you type the AI keys and the Wi-Fi in again. |
| `ALLOW_MULTIPLE_ADMINS` | `false` | Adds a **Create account** tab to the admin portal's sign-in page, so more people can make admin accounts. Each brings their own AI keys. |
| `AVATAR_PROMPT` | built in | Replaces the art direction sent with each photo. |
| `VIDEO_CONCURRENCY` | `3` | How many super celebration videos are made at once, across all rooms. The rest wait in line. |

Older versions read more settings: `PLAY_URL`, `ADMIN_SERVICE_URL`, `ADMIN_SERVICE_PORT`, `ADMIN_ALLOWED_EMAILS`, `ADMIN_PASSWORD_AUTH`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AVATAR_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, and the model settings. The server ignores them. `just env` moves `PLAY_URL` into `CUSTOM_DOMAIN` and lists the rest at the end of `.env` as no longer read.

## Limits

Every room has hard limits, so the app is built and tested for a known size of party. The server refuses anything past them, and the screens say so before you get there.

| What | Limit |
|---|---|
| Players in a room, host included | 50 |
| Players on a team | 10 |
| Games in a room | 40 |
| Materials on a game | 20 |
| Words and phrases in a Guess the word game | 100 |
| Actions in a Random action game, and throw-off words | 20 each |
| Party photos in a room | 300 |
| Super celebrations in a room (made or on their way) | 200 |
| Super celebrations per player | 10 |

They live in `packages/shared/src` (`MAX_PLAYERS`, `MAX_TEAM_SIZE` and `MAX_GAMES` in `lineups.ts`, `MATERIALS_MAX` in `materials.ts`, `wordLimits` in `gameTypes.ts`, `GALLERY_MAX_PHOTOS` in `gallery.ts`, `SUPER_CELEBRATIONS_MAX` and `SUPER_CELEBRATIONS_PER_PLAYER_MAX` in `superCelebrations.ts`). Photos and super celebrations past the limit are refused until some are deleted.

## Add a game to the library

The library is the JSON files in `apps/server/game-templates/`, one per game, and every room sees the same ones. To add a game, copy one of them, give the copy a new name of lowercase words joined by dashes, such as `pie-toss.json` (that name is the game's id), and edit its fields:

- `name`, `emoji`, and `instructions`, as shown to players.
- `type`: `countdown`, `stopwatch`, `guess`, `roundrobin`, `hotpotato`, or `randomaction`. `playMode` is `together` or `turns`, and `ranking` is `first-wins` or `first-loses`.
- `materials`: what the game needs, each `{ "name": "10 straws", "perTeam": true }`; `perTeam` means one for each team. Rooms get them unchecked. Leave it out for a game that needs nothing. `just translate-library` adds each item's `translations` and the `source` they were made from; `pnpm test` fails while an item lacks a language or its name changed since.
- `playersPerTeam`: how many players each team sends, or `"all"`. Every library game has one, so **Pick players** can deal its lineups.
- `durationSec`, `scene` (the animation), and `words`, the word pool or the random actions.
- `videoUrl`: a YouTube or Instagram link, or `null`. A template can't hold an uploaded file.
- `tags`: up to eight lowercase words joined by dashes, for the library's filters.
- `translations`: the name and instructions in every other language. Write the game in English, then run `just translate-library` to fill them in. It uses the OpenAI key and translation model of the first admin account in the admin portal. It translates only what is missing or out of date, so run it again after any edit; `pnpm test` fails while a template's translations lag behind its English. Words and actions are never translated.

Added to a room, a library game arrives in the room's language, with the other languages already translated, so nothing waits for the AI. The library page shows each game in the host's language and searches every language.

Restart the server to load it. A file with a mistake stops the server with the file's name and the field that's wrong, and `pnpm test` checks every file too. A template holds no players, teams, or results: it is only how to set a game up.

## Data and backups

The server keeps everything in `DATA_DIR`: the database file, `secret.key`, and the `uploads` folder with photos, avatars, videos, and songs. To back up the party, copy that folder. Keep `secret.key` with the database: without it, the AI keys and the Wi-Fi in the backup can't be read. If you set `SECRET_KEY` instead, keep a copy of it apart from the backup. To start over, stop the server and run `just reset-data`, which deletes the folder, its key included.

## Project layout

This repository is a pnpm workspace with four packages.

| Package | Contents |
| --- | --- |
| `packages/shared` | The contract the server and the web app share: entity schemas, the HTTP route tables for the game and the admin portal, the live show state machine, scoring, AI model defaults, and socket event types. |
| `packages/db` | The SQLite schema, its migrations, and `openDb`, plus PIN and password hashing and launch passes. |
| `apps/server` | The Fastify server: the game's API, the admin portal's API (`src/portal/`), Socket.IO for live updates, uploads, the AI clients, and the encryption of secrets. It serves the built web app too. |
| `apps/web` | The React app: the TV screen, the player pages, the host pages (`src/pages/host/`), the admin portal (`src/pages/portal/`), and the PixiJS animations. |

These scripts run from the repository root.

| Script | What it does |
| --- | --- |
| `pnpm dev` | Opens the dev dashboard, the same as `just dev`. |
| `pnpm build` | Builds the web app into `apps/web/dist`. |
| `pnpm start` | Starts the server. It serves the built web app too, admin portal included. |
| `pnpm test` | Runs every package's tests. |
| `pnpm typecheck` | Type-checks every package. |
| `pnpm db:generate` | Generates a database migration after you change `packages/db/src/schema.ts`. |

For how the pieces fit together, read [docs/architecture.md](docs/architecture.md).
