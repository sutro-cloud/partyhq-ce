# Coding standards

These are the rules every change follows, whoever writes it. Most of them are enforced by `just check`, so a change that breaks one fails before review. The rest are written here because no tool can check them yet. When you find yourself correcting the same thing twice, turn it into a lint rule or a check instead of another paragraph here.

## The gate

`just check` runs, in order:

| Step | Command | What it catches |
| --- | --- | --- |
| Format | `prettier --check .` | Any file not in the house format (`.prettierrc.json`: 160 columns, single quotes, trailing commas). |
| Lint | `eslint .` (through `scripts/lint.sh`, cached per lockfile) | Type-aware bugs (floating promises, unsafe `any`, misused promises), React hook rules, `interface` where `type` belongs, `console.log` in browser code, import boundaries between packages, the design system's class and colour rules (`partyhq/design-tokens`, `scripts/eslint/design-tokens.js`), files over 800 lines, and `eslint-disable` comments without a reason. |
| Types | `tsc` in every package | Strict TypeScript with `noUncheckedIndexedAccess`. |
| Unused code | `knip` | Unused files, exports, types, and dependencies, and dependencies used but not declared. |
| Tests | `vitest` in `packages/shared` and `apps/server`, and the web app's label and catalog checks | Behavior, and every user-facing label present in every language. |

Work is done when `just check` passes. `just fix` formats everything and applies the safe lint fixes. `just lint` and `just knip` run one step on its own. In Claude Code, the project hook in `.claude/settings.json` formats and lints each file right after it is edited, and reports the errors that remain.

While you iterate on one test file, run it alone: `pnpm --filter @playgiving/server exec vitest run src/games/games.test.ts`.

## Lint suppressions only shrink

The codebase predates the lint rules. Its existing violations are recorded in `eslint-suppressions.json`, counted per file and per rule. ESLint passes as long as no file has more violations of a rule than the file records, so new code must follow every rule while old code is fixed over time.

- Never edit `eslint-suppressions.json` by hand, and never run `eslint --suppress-all` or `--suppress-rule` to make a failure go away.
- After you fix old violations, run `just lint-prune`, which deletes the entries that are now fixed.
- When you change a file, fixing its suppressed violations is welcome but not required. Keep that work in its own change when it is large.
- An `eslint-disable` comment is a last resort. It must name the rule and give the reason after `--`, as in `// eslint-disable-next-line no-misleading-character-class -- the ranges are whole Unicode blocks, not combined characters`. Lint fails on a disable without a reason, and on one that no longer silences anything.

## Packages and boundaries

The workspace has two packages and two apps. Lint enforces the import boundaries, and its error message says why each one exists.

- `packages/shared` runs in browsers and on the server. It imports neither `@playgiving/db`, Node built-ins, nor any app.
- `packages/db` owns the SQLite schema, migrations, and `openDb`. Only the server and its scripts import it.
- `apps/web` talks to the server over HTTP and the socket only. It never imports `@playgiving/db`, the server, or Node built-ins.
- The admin portal (`apps/web/src/pages/portal/`) is its own lazy chunk with its own React Query client (`portal/api.ts`). It uses the UI kit and `call` from `api/client.ts`, but never the game's `api/queries.ts`, session, or theme hooks.

## The contract comes first

Every shape that crosses the network is a zod schema in `packages/shared`, and its TypeScript type is `z.infer` of that schema. Never write the type by hand next to the schema.

- An endpoint is an entry in the `routes` table (`packages/shared/src/api.ts`) or `adminRoutes` (`packages/shared/src/adminApi.ts`) before it is code. The server registers it with `handle(routes.x, …)` (`createHandle` in `apps/server/src/http.ts`, `createPortalHandle` in `apps/server/src/portal/http.ts`), and the web app calls it with `call(routes.x)`, `useApi('x')`, or the query hooks in `apps/web/src/api/queries.ts`. Never write a path string twice.
- Parse external data at the boundary, once: request bodies, responses, environment variables (`parseConfig` in `apps/server/src/config.ts`), files read from disk (`GameTemplateFile` for the library), and AI provider replies. Inside the boundary, trust the types.
- Ids are branded (`GameId`, `PlayerId`, `TeamId` in `packages/shared/src/ids.ts`). Pass the branded type, not `string`, and create one only where data enters the system.
- Response schemas strip fields they don't list. Never return a database row directly; map it (`toPlayer`, `toTeam`, `toGame` in `apps/server/src/db/mappers.ts`).

## Types

- Use `type`, never `interface` (lint). Only a global augmentation, such as `Window` in `apps/web/src/stage/ControlledVideo.tsx`, needs `interface`.
- No `any`. Use `unknown` and parse it. Tests may read untyped JSON responses.
- No non-null assertions (`!`) in new code. Handle the missing case, or restructure so the type proves it is present. Tests may use them.
- Make illegal states unrepresentable: a discriminated union on a `kind` or `phase` field, not a set of optional fields that only some combinations of make sense (`LiveState` in `packages/shared/src/live.ts` is the model).
- Domain logic that has no I/O is a pure function in `packages/shared` (`applyLiveCommand`, `computeStandings`), tested on its own, and called by the server and the web app alike.

## Errors and user-facing text

- A refusal is `throw new HttpError(status, msg('someKey', params))` (`apps/server/src/http-error.ts`). The message is an i18n key, rendered in the reader's language when it is sent. Never send an English string.
- Every word a person reads comes from a typed catalog (`docs/i18n.md`), the game's or the portal's `portal` namespace. The label checks fail when a word is typed into JSX, and the typecheck fails when a language is missing a key.
- A failure that can happen in normal use (a provider refusing, an AI job failing, a download failing) is a state the UI can show, such as an avatar job marked `failed`, not an exception that escapes.

## The server

- Every query that reads or writes room data is scoped by the request's room (`Ctx.roomId`). The handler boundary checks `:id` path params against it. Ids that arrive in a body are looked up with the room in the query. In the portal, every room query is scoped by the signed-in account.
- After a change, call `realtime.changed(roomId, entity)`. The socket announces what changed. It never carries the data (`docs/architecture.md`, "Data changes are announcements").
- The server runs no timers for the live show. State stores absolute timestamps, and clients compute the clock.
- A room's AI comes from its owner's keys: `roomAi` in `apps/server/src/ai.ts` opens them on every use, and each client is null without its key. Never read an AI key from the environment, and never cache an opened key.
- Anything slow or external (OpenAI, Gemini, yt-dlp, ffmpeg) sits behind a function in `Deps` or a `buildApp` option, so tests pass a fake. Tests never reach the network.
- Values the database must not hold readable (the AI keys, a room's Wi-Fi) go through `seal` and `open` in `apps/server/src/secrets.ts`. Never store or log them in the clear.
- Background work must survive a restart. Until durable jobs exist (`docs/public-launch-plan.md`, phase 3), a job's state lives in a database row, and boot resumes or fails it.

## The web app

- Read server data through React Query: the hooks and `entityQueries` in `apps/web/src/api/queries.ts`, or `portal/api.ts` in the portal. Write with `useApi`. A socket `data:changed` refetches the collection (`invalidateEntity`).
- Follow the Rules of Hooks. Call every hook before any early return, and never name a plain function `useSomething`.
- Build UI from the kit and tokens in `apps/web/src/ui/`. The **design-system** skill and `docs/design-system.md` say which.
- No `console.log` in browser code. `console.warn` and `console.error` are allowed for real problems.

## Async code

- Every promise is awaited, returned, or handed to something that handles its rejection. `void promise` is allowed only for fire-and-forget work whose failure is already handled inside it, and needs a comment saying where when that is not obvious.
- Don't pass an `async` function where a callback's return value is ignored (an event handler, `process.on`) unless its errors are caught inside.
- In tests, `await` cleanup (`await app.stop()`), or the next test races it.

## Tests

- Test behavior through the public surface: HTTP routes with `startTestApp` (`apps/server/src/test-helpers.ts`), and pure functions directly. Don't assert on private helpers or call counts unless the count is the behavior.
- AI is faked per test: pass `generateAvatar`, `translate`, `makeVideo`, and the rest to `startTestApp`, or a whole `makeAi` for tests about which keys turn which features on. `noAi` turns every feature off.
- A bug fix comes with a test that fails without the fix.
- Name a test after the behavior it proves: `it('refuses a login after ten tries a minute')`, not `it('works')`.

## Files, names, and comments

- A file stays under 800 lines (lint enforces it). Split by concern before it gets there.
- Use the domain's words, the ones `docs/architecture.md` uses: room, host, player, team, game, live show, lineup, results, podium, admin portal, account. Don't invent synonyms.
- A comment explains why, or a fact the code can't show. JSDoc on exported functions and types says what they mean to a caller. Never narrate what the next line does, and never leave commented-out code.
- Delete dead code instead of keeping it "just in case". knip reports what nothing uses.

## Dependencies, data, and secrets

- Ask before adding a dependency. Prefer the platform, then a dependency the workspace already has.
- Change the schema in `packages/db/src/schema.ts`, then run `pnpm db:generate`. Never edit a migration that has been applied. The server runs the migrations in `packages/db/drizzle/` at every start.
- Settings live in `.env` (and `.env.production` for `just start`). Secrets never go in code, tests, fixtures, or logs. `DATA_DIR/secret.key` is never committed or copied into an image.

## Docs move with the code

A change that makes a doc untrue fixes the doc in the same change: `docs/architecture.md` for how things work, the README for commands and settings, `docs/i18n.md` for text, and `docs/design-system.md` and `docs/design-guidelines.md` for UI. A change that moves an item in `docs/public-launch-plan.md` (a status row, a decision, a phase) updates the plan in the same change.
