# How PlayGiving fits together

PlayGiving has one server and one web app, and both build against a shared contract package. This page explains the three ideas that hold it together: the route table, the live show state, and the scene registry. Read it before you add a feature.

## One contract, two consumers

`packages/shared` owns every shape that crosses the network. The server and the web app import it as TypeScript source, so a change there shows up as a type error on both sides.

The center of it is the `routes` table in `packages/shared/src/api.ts`. Each entry names a method, a path, who may call it (`public`, `user`, or `admin`), the body schema, and the response schema.

- The server registers every route from this table through `createHandle` in `apps/server/src/http.ts`. That one function checks the session cookie, enforces the auth level, parses the body and the `:id` parameter, receives uploads, and parses the handler's return value through the response schema. Parsing the response strips fields the schema does not list, so a database column such as `pin_hash` cannot reach a client.
- The web app calls the server through the same table, and it parses each response with the same schema. If the server and the client drift apart, the client throws at the call site instead of rendering bad data.

To add an endpoint, add an entry to `routes`, then register a handler for it on the server and call it from the web app. You never write a path string twice.

## The live show is a state machine

Every screen shows the same thing at the same moment because the server owns one `LiveState` value, defined in `packages/shared/src/live.ts`. Its `phase` is one of `lobby`, `overview`, `playing`, `paused`, `results`, or `podium`.

The host changes it by sending a `LiveCommand` to `POST /api/live/command`. The pure function `applyLiveCommand` decides the next state or returns an error. For example, it refuses `start` in the lobby because no game is selected. The server saves the new state to the `kv` table, so a restart comes back on the same screen, and broadcasts it over Socket.IO as `live:state`.

The server runs no timers. A `playing` state stores absolute server timestamps: `goAt`, when the countdown ends, and `endsAt`, when time runs out. Each client calls `liveClock(state, serverNow)` to work out whether it is in the countdown, running, paused, or out of time. Clients keep an estimate of the server clock by sending `time:ping` over the socket. A phone that joins halfway through a game therefore shows the same second as the TV.

The overview phase also carries `video`, which says how the host wants the explainer video on the main screen. `playing` and `fullscreen` are plain state, so a reloaded TV comes back the same. A seek is relative to wherever the TV's player is, so `seek` holds a numbered event: `ControlledVideo` in `apps/web/src/stage/ControlledVideo.tsx` applies each new `id` once, through the YouTube IFrame Player API or the `<video>` element. Fullscreen is a layout change around the same player, never a new one, so the video keeps its position. Browser fullscreen needs a click on the TV page itself, so the TV's start splash requests it.

Pausing turns the remaining time into `remainingMs`. Resuming plays the countdown again and sets new timestamps from the remaining time.

## Data changes are announcements, not payloads

When the host edits a player, a team, a game, a result, or the settings, the server broadcasts `data:changed` with the entity name. Each client refetches that one collection through React Query. The server never pushes entity data over the socket, so the HTTP routes stay the only way to read data.

## Reactions are events, not data

`POST /api/reactions` checks a per-player cooldown, which comes from `reactionCooldownSec` in the settings, and broadcasts a `reaction` socket event; the server stores nothing. `REACTIONS` in `packages/shared/src/reactions.ts` lists each reaction's emoji, catchphrase, and move (`hop`, `spin`, `shake`, or `dance`). On the TV, `ReactionLayer` in `apps/web/src/stage/ReactionLayer.tsx` pops the player's character up from the bottom of the screen. Players who are in the running game are left out of that layer, because `SceneCanvas` finds their rigs through `SceneCharacter.puppets` and calls `react`, which layers the move on top of the scene's own pose. To add a reaction, add an entry to `REACTIONS` and its key to `REACTION_KEYS`.

## Lineups and completion live on the game

`Game.participants` lists who plays; `null` means everyone on a team. `lineup(show, game)` in `apps/web/src/api/queries.ts` turns it into per-team rosters, and every screen that needs the players of a game goes through it: the scene cast, the overview footer, and the phone's "You're up" chip. `Game.completed` is the host's checkmark. Saving results sets it, and the host can flip it either way. It never affects points.

## Points come from ranks

The database stores each team's rank in each game, never points. `computeStandings` in `packages/shared/src/scoring.ts` turns ranks into points with the `pointsByRank` table from the settings. When you change the points table, every past game is scored again. Tied teams share a rank and get the same points.

## Animations come from a scene registry

A mini game names a scene: `race`, `hop`, `toss`, or `think`. `SCENES` in `packages/shared/src/scenes.ts` lists the keys with a label and an emoji for the editor. Each key has an implementation in `apps/web/src/stage/scenes/`, and the registry type requires one for every key.

A scene is a PixiJS drawing function. It receives the characters grouped by team and a function that returns the current `liveClock`. It animates from the clock's `progress` and stage, so it stays in sync with the timer on every screen.

To add a scene, add its key to `SCENE_KEYS` and `SCENES`. Then write its file in `apps/web/src/stage/scenes/` and add it to the `scenes` object in `index.ts` there. The type checker rejects that object until every key has a scene.

## Avatars

The photo, avatar, and generate routes accept the host for any player and a player for themselves only. Any other caller gets a 403. `POST /api/players/:id/avatar/generate` marks the player's avatar job as `generating` and returns at once. In the background, the server shrinks the stored photo to at most 1024 pixels and sends it to the configured provider, together with the style reference. When the image arrives, the server saves it and broadcasts `data:changed` for players.

The OpenAI provider asks `gpt-image-2.6-flare` for an 8-frame looping GIF. GIF output is a preview that OpenAI enables per account, so when OpenAI refuses the GIF request, the provider asks once more for a still PNG. Gemini always returns a still image.

The style reference keeps every character in one look. It is a frozen PNG of the first frame of an avatar, stored under the `avatarStyle` key in the `kv` table and owned by `AvatarStyle` in `apps/server/src/avatar/style.ts`. The first successful avatar becomes the reference automatically, and the host can replace it with another player's avatar or clear it. Every request sends the reference as the second input image, and `buildAvatarPrompt` in `apps/server/src/avatar/prompt.ts` tells the model to take only the likeness from the photo and only the art style from the reference. `AVATAR_PROMPT` replaces the shared art direction in that file.

Heads are drawn once, on the server. `HeadSheets` in `apps/server/src/avatar/heads.ts` turns an avatar or reaction face into a WebP strip with one 192-pixel square per GIF frame. An AI avatar sits on a flat background, so it flood-fills that background away from the edges, trims the coat off along a rounded line through the scarf, and adds an ink outline; chins sit at different heights in different avatars, so the cut stays well below them. A picture without a flat background is kept whole and marked `cutout: false`, and screens frame it in the round badge with the team ring. Sheets are cached under `uploads/heads/` with a version in the name, drawn as soon as an avatar or reaction face is saved, backfilled at boot, and deleted with their upload. Screens ask for them with `POST /api/heads`, batched so a whole cast is one request; `bakeHead` in `apps/web/src/stage/heads.ts` decodes one image per head off the main thread, Pixi makes one texture per head with a rectangle per frame, and `HeadCanvas` draws the same strip in HTML. Every head is drawn in front of the body, so no face is ever hidden. Doing this in the browser used to freeze the TV for about two seconds, and a phone for longer, right when a game's countdown started; the overview also fetches the next game's heads ahead of time.

Reaction faces are GIFs too. When an avatar finishes, `AvatarService` queues one provider call per reaction, at most four at a time, with the avatar's first frame as the only input image and the expression from `REACTIONS[kind].face`. Each finished face is kept only if the player still has the avatar it was drawn from, and lands in the `reaction_faces` JSON column. A new or hand-uploaded avatar clears the column and deletes the files. The scene loads a face the first time that player uses that reaction and swaps it onto the rig for the length of the reaction.

The leaderboard and the podium reuse reaction faces as moods. `moodForPlace` in `apps/web/src/stage/moods.ts` maps a team's place to `cheer`, `flex`, or `sad` once any game is scored, and to the plain avatar before that. The podium draws each player as a `Character` (`apps/web/src/stage/Character.tsx`): an HTML figure with a `HeadCanvas` head, a body, and two-part arms that act out the mood with Motion.

The providers live in `apps/server/src/avatar/providers.ts`, and each one is a single function that takes a photo, a reference, and the art direction, and returns an image. To add a provider, add a function there and an entry to its registry, then add its key to the config parser in `apps/server/src/config.ts`.

If the server restarts during a job, it marks the job `failed` on the next boot so the host can retry.

## Rooms

Every party lives in a room, and a login is a room name, a username, and a PIN. Players, teams, and games each carry a `room_id`; results and sessions belong to a room through their game and player; the `kv` table is keyed by room and key, so settings, the theme, the avatar style, and the live state are each a room's own. Usernames are unique within a room, so two rooms can each have a "gaby". Rooms are made in the admin site (see below), which also makes each room's first host player. A room's last host can't be demoted or deleted. Before login, public routes have no room, so the login screen wears the default theme.

A request's room is its session player's (`Ctx.roomId` in `http.ts`), or the host's room on a public route before login, which is how the login screen shows the main party's theme. The handler boundary also checks every `:id` in a path against that room, so another room's player, team, or game answers 404 exactly like a missing one, before the handler runs. Ids that arrive in a body (team assignments, lineups, results, the avatar style) are looked up with the room in the query. `LiveRooms` keeps one `LiveStore` per room, made on first use. Each socket joins a socket.io room named by its room id, and `Realtime` sends data changes, live state, reactions, and host presence to that room only; the downloaded song audio and voice clips are shared files, so they announce to every room.

## The admin site

The admin site is a second service: `apps/admin-server` (Fastify, port 3100) and `apps/admin-web` (React, served by it in production and by Vite on 5174 in dev). Hosts sign in with Google and make, rename, re-PIN, open, and delete rooms. Its HTTP contract is `adminRoutes` in `packages/shared/src/adminApi.ts`, in the same shape as the game's `routes`; its boundary (`apps/admin-server/src/http.ts`) treats any `:id` that is not one of the account's own live rooms as missing.

Google sign-in is the authorization code flow with PKCE and a nonce, written out in `apps/admin-server/src/google.ts` with no library. The state, nonce, and PKCE verifier ride in a ten-minute cookie scoped to the callback path. The ID token comes straight from Google's token endpoint, authenticated with the client secret, so the server checks its issuer, audience, expiry, and nonce but not its signature (OpenID Connect Core 3.1.3.7). Only verified emails get in, and when `ADMIN_ALLOWED_EMAILS` isn't empty, only those on it. A Google account is keyed by Google's `sub`.

The other way in is an email and a password, on unless `ADMIN_PASSWORD_AUTH=false`. The sign-in page's **Create account** makes one (`POST /api/auth/signup`), and the password is hashed with the same salted scrypt as PINs. An account row has exactly one of `google_sub` and `password_hash`, which a check constraint enforces, and the email is unique among password accounts. Nobody proves they own a password account's email, so a Google sign-in never merges into a password account with the same email: that would let whoever typed the email first into the owner's account. They stay two accounts. Sign-up checks a non-empty `ADMIN_ALLOWED_EMAILS` too, but only against the address typed. Turning `ADMIN_PASSWORD_AUTH` off signs password accounts out at the boundary (`createHandle`'s `usable`), not just their sign-in form. There is no email to send a reset link to, so a forgotten password is reset by whoever runs the server: `just set-password <email>` (`resetPassword` in `accounts.ts`) sets a new one and ends the account's sessions.

Either way, the session is an `account_sessions` row holding a hash of the cookie's token, like the game's player sessions.

Sign-up asks only for an email and a password. An account's `name` (its display name) and `username` are who it is in its rooms, and **New room** asks for both before the first room (`PUT /api/account/profile`, once). A Google account starts with Google's name, which later sign-ins no longer overwrite; a password account starts with neither. The username is unique across accounts and fixed once set. `createRoom` makes the room's host player from the two, with the account's id in `players.account_id`, and refuses an account without them. Unique across accounts means two accounts never collide when they host the same room. It is fixed because the host players already made carry it.

The two services share the SQLite file and never call each other. Three tables carry everything between them:

- `rooms.owner_account_id` says whose admin site lists a room. A room made before the admin site existed has none until `just assign-room` gives it to someone, which also links the room's host player with that account's username.
- `launch_tokens` holds one-minute, single-use passes. "Open the TV" and "Host remote" ask the admin service for a link to `PLAY_URL/launch?to=tv#<pass>`; the game's `/launch` page spends the pass through `POST /api/auth/launch`, which signs that browser in as the room's host player, then wipes the pass from the address bar. The pass sits in the URL fragment, so it never reaches a server log or a Referer.
- `rooms.deleted_at` is how a room is deleted. The admin service sets it and ends the room's sessions; from then on logins and passes refuse the room. The game server sweeps every ten seconds and on start (`purgeDeletedRooms` in `apps/server/src/rooms/purge.ts`): it removes every upload named in the room's players, games, and `kv` rows, deletes the room (everything else cascades), and drops its live show and sockets. Files go first, so a crash midway is simply redone. The game owns the uploads folder; the admin service never touches it.

The admin site wears the game's Thanksgiving look by importing the game's UI kit from `apps/web/src` through the `@web` alias. `looks.ts` and `WordmarkLook.tsx` hold the parts with no data fetching, so it can use them without the game's API.

## Where data lives

The server stores everything in `DATA_DIR`. The SQLite database holds rooms, players, teams, games, results, sessions, and the `kv` table for each room's settings and live state. The schema, the migrations, and `openDb` live in `packages/db`, which both servers import. Migrations run with foreign keys off, then `openDb` checks every reference and turns them back on, so a migration can rebuild a table without its drop cascading. Uploaded photos, avatars, videos, and songs go in `DATA_DIR/uploads/<kind>/` under random file names, and the server serves them at `/uploads/`. The game server runs the Drizzle migrations in `packages/db/drizzle/` at every start, so an empty `DATA_DIR` becomes a working database. The admin service opens the same file with `waitForGame` and waits until every migration is applied, so the two never migrate at once.

## Themes

The active theme and the custom theme live in the `kv` table, owned by `ThemeService` in `apps/server/src/theme/service.ts`, and `GET /api/theme` is public so the login screen is themed too. Thanksgiving and Christmas are defined in `apps/web/src/ui/looks.ts`: a palette, a mascot image from `apps/web/src/assets/`, the particles that fall across the backdrop, and a favicon. A custom theme is drawn from the host's description: the configured AI provider draws a mascot (`createLogoDrawer` in `apps/server/src/avatar/providers.ts`), `prepareLogo` clears any flat background and trims it, and `paletteFromLogo` in `apps/server/src/theme/palette.ts` reads the logo's three strongest hues and rebuilds every colour at a fixed saturation and lightness, so contrast holds whatever the AI drew.

On every screen, `useApplyTheme` writes the palette onto `<html>` as CSS variables: the four `--sky-*` stops that the backdrop gradient uses, and the `--color-*` tokens for the accent colours. Inline variables on `<html>` override the stylesheet's defaults. `--color-cranberry` and `--color-leaf` are deliberately not themed, because they mean danger and go.

## The game library is files

Ready-made games live in `apps/server/game-templates/`, one JSON file per game, named by the template's id. They are part of the code, not the database, so every room and every install sees the same library, and a change to one goes through review like any other change. A template is a `CreateGameBody` plus `tags`, checked by `GameTemplateFile` with unknown keys refused; the server reads them all at start (`loadGameTemplates` in `apps/server/src/games/templates.ts`) and stops on a bad file, naming it. `GET /api/game-templates` filters by type, play mode, and tag, and matches every word of `q` anywhere in a template, ignoring case and accents. `POST /api/games/from-template` adds one to the host's room through the same insert as a game typed by hand, so an Instagram link starts its download and random actions get their voice clips. The copy is the room's: changing it never touches the template. The route contract gained a `query` schema for this search, parsed on the server and typed in the client like a body.

## Instagram videos are downloaded

Instagram's embed player cannot be controlled from the page around it, so an Instagram link is turned into an ordinary video file. Saving one stores the post's shortcode with `video_job = 'downloading'` and starts `VideoDownloads` (`apps/server/src/games/downloads.ts`), which runs yt-dlp from `.tools/ytdlp/` (or one on `PATH`) into a reserved upload path. When it finishes, the game becomes a `file` video with `video_source` set to the post's link, so the remote controls it like an upload and the editor still shows the link. The file only lands if the game still points at the same post, so changing the link mid-download is safe. Until then, or when a download fails, the game is an `instagram` video carrying the download status, and screens show Instagram's embed. Downloads still marked `downloading` when the server starts are run again. Tests pass a fake `downloadVideo` to `buildApp`, so they never reach Instagram.

## Game types and checkpoints

A game's `type` (`countdown` or `stopwatch`, listed in `GAME_TYPES` in `packages/shared/src/gameTypes.ts`) only changes how the timer reads: `timerMs` in `apps/web/src/stage/gameClock.ts` shows the time left or the time so far from the same `liveClock`, and `durationSec` is the countdown length or the time limit. The `checkpoint` live command stamps a team with game time (`elapsedMs`, so pauses and the 3, 2, 1 do not count) and is refused before GO or for a team outside the game's lineup; `LiveEnv.teamIds` supplies the lineup. When every lineup team has a checkpoint the reducer moves to `results`, and `playing`, `paused`, and `results` all carry the checkpoints. `ranksFromCheckpoints` turns them into places under the game's `ranking` (`first-wins` or `first-loses`); teams that finish at the same moment, or never finish, share a place. The remote suggests those places on the results screen, and the host still saves them, so a mis-tap never scores on its own.

## Turn-based games: one team at a time, and round robin

A `guess` game runs in its own `turn` phase instead of `playing`, because the clock is per team. The state holds the team order (the lineup), whose turn it is, the word on screen, every word drawn so far (so none repeats), and a `TurnTimer` that is `idle` until the host draws, `running` until `endsAt`, or `paused` with time left; `turnClock` reads it like `liveClock` reads a game. `draw` picks an unused word from the game's pool with `LiveEnv.random` and starts the timer, `redraw` swaps the word without touching the timer, `guessed` stamps the team's checkpoint with its elapsed time, and `nextTurn` moves on without one; after the last team the reducer goes to `results`, where the usual `ranksFromCheckpoints` places the fastest guess first. `LiveEnv.game` gives the reducer the game's type, time, lineup, and words. The TV shows the word; `TurnView` deliberately shows phones only that the word is on the TV, since the guesser's own phone would otherwise give it away.

A `roundrobin` game uses the same `turn` phase. Its `rounds` are the matches from `roundRobinSchedule` (every pair once; it never makes a team play three matches in a row, and for three teams gives A–B, B–C, A–C). `startRound` runs a match's stopwatch, `won` records a checkpoint for the winner with the match's index in `round`, and `nextTurn` ends a match without one. `ranksFromWins` places teams by wins, then by total winning time; `suggestedRanks` picks it or `ranksFromCheckpoints` by game type, so the remote's results screen works for every type. `MatchView` and `MatchControls` are the round robin's TV and remote screens, and `RoundRobinExplainer` animates the real schedule in the game editor.

Every game except a round robin has a `playMode`: `together` or `turns`. `start` picks the phase from the type and mode. Countdown and stopwatch games played `together` use the `playing` phase; Guess the word played `together` does too, with the shared `word` and `used` carried on `playing` and `paused` so `redraw` and resume keep them. Played `turns`, every type gets the `turn` phase with one team per round. Guess the word starts a turn with `draw`; countdown and stopwatch turns start with `startRound`, and `won` records the team's time. `TeamTurnView` and `TeamTurnControls` are their TV and remote screens. Migration `0006_game_play_mode` added the column, with existing Guess the word games set to `turns`.

## Elimination games: hot potato and random action

A `hotpotato` game uses its own `potato` phase. The music plays from `resumedAt` to `stopsAt`, a random moment between a third of the game's time and all of it (`pause` brings it forward to now); past `stopsAt` the music has stopped, with no server tick, the same way the other clocks run on absolute timestamps. `out` and `backIn` mark players while it is stopped, and only this round's outs can be undone. When a team's last player goes, it gets a checkpoint stamped with the music played so far; `resume` adds the stretch to `playedMs` and draws the next stop, and refuses once one team is left. The ranking is always first out loses, so the team still standing is 1st. `playsEveryone` makes the lineup every team with players, on the server (`LiveGame.rosters`) and the web (`lineup`). The TV's `PotatoView` pauses the looping song at the stop and plays it on resume; `PotatoControls` is the remote.

A `randomaction` game uses the `action` phase: `showAction` picks any action from the game's list (`words`), repeats allowed, and starts a new round; `showDecoy` does the same from its throw-off words (`decoys`) and sets `decoy`, which only the remote reads, so the TV shows and voices a throw-off exactly like an action. Players can go out at any time. Both elimination phases share `out`, `backIn`, `withOuts`, and `teamsLeft`. A team's checkpoint is stamped when its last player goes out: the music played so far in hot potato, the time since the start in random action. On the web, `stage/views/Elimination.tsx` holds the shared screen (`EliminationStage`, team cards) with `PotatoView` and `ActionView`, and `pages/admin/EliminationControls.tsx` holds the shared player list with `PotatoControls` and `ActionControls`.

## Songs

A `Song` is an uploaded file or a YouTube video. A game has its own song (`music`: `music_path` or `music_youtube_id`, set by `uploadGameMusic` or `setGameMusicLink`) and a `noMusic` switch; Settings has two songs, `defaultMusic` and `podiumMusic`, each kept under its own kv key (`settings/store.ts`) and changed only through its upload, link, and delete routes, so the settings form never carries them. The podium plays `podiumMusic` alone; it never falls back to the default song. `gameSong(game, settings)` decides what plays: nothing with `noMusic`, else the game's song, else the default. Hot potato's start check (`LiveGame.hasMusic`) uses the same rule on the server. On the TV, every game view hands its song to `SongPlayer` with `playing`, `paused` (resume continues), or `stopped` (back to the start); a file plays in an audio element and a YouTube song in a small corner player through the IFrame API, looping when it ends.

A YouTube song's audio is downloaded once per video by `SongAudioDownloads` (`media/songAudio.ts`) with yt-dlp, to `music/youtube-<id>.m4a` (written as `.partial` and renamed when whole). Setting a link starts it, and boot starts it for every YouTube song already set. Each YouTube `Song` carries `audio` (`downloading`, `ready` with a URL, or `failed` with a reason); `SongPlayer` plays the file once it is ready and uses YouTube's corner player until then. `toGame` and `getSettings` take the status lookup as a parameter; `readSettings` is the song-free read for features that only need the title or the reaction cooldown.

## Voice clips

Random action reads each action aloud on the TV. `SpeechClips` (`media/speech.ts`) makes one MP3 per action with OpenAI's speech API (`OPENAI_SPEECH_MODEL`, `OPENAI_SPEECH_VOICE`), named by a hash of the voice and text (`speech/<hash>.mp3`), written as `.partial` and renamed when whole. Saving a random action game asks for any missing clips, and boot does too; each finished clip refreshes `games`. `Game.speech` maps each action to its clip. On the TV, `useAnnouncer` in `Elimination.tsx` plays the clip when the round changes, or the browser's `speechSynthesis` while the clip is still missing, and `SongPlayer` dips its `volume` while it speaks.

## Celebrations

`isCelebration(prev, next, type, rosters)` (`shared/src/celebrations.ts`) decides from two live states whether the TV cheers: the last team to finish (playing straight into results), a guess with everybody guessing, a new checkpoint in a turn (a match won, a word guessed, a turn finished), or an elimination game down to one team. `useCelebrations` in `stage/celebrate.ts` runs it on the TV only, and `celebrate()` plays `public/sounds/celebration.mp3` (made with ElevenLabs sound effects, loudness-normalized) with a burst of confetti. Time running out is the clock's moment, so the timed game view calls `celebrate()` itself for countdown and stopwatch games.

## Host presence

The TV is logged in as the host, so a host session alone does not mean the host is around. Every host page (`AdminLayout`) calls `useRemotePresence`, which sends `remote:presence` over the socket while it is mounted (and again after a reconnect). The server keeps the set of host connections that sent it, drops one when it disconnects, and broadcasts `host:presence` whenever that set goes from empty to not or back; new connections get the current value. The lobby reads it from `useLive().hostHere` to say "The host is picking the next game" or "Waiting for the host".

## Small pictures

Player pictures (avatars, reaction faces, photos) go to every screen as small versions: `SmallImages` (`media/smallImages.ts`) turns an original into a 256 px WebP, animated when the original is (an avatar GIF of about 1 MB becomes about 80 KB). A small picture's path is a pure function of its original's (`small/v1/<original path>.webp`), so `toPlayer` always hands out small URLs, and the `/uploads/small/*` route makes a missing one on its first request; boot makes them all in the background, and deleting an upload deletes its small version. Head sheets are still drawn from the original: `HeadSheets.sourceOf` maps a small URL back with `originalOfSmall`. Bumping `VERSION` remakes them all.
