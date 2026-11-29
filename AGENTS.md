# Working in this repository

PartyHQ is a party game show: guests play on their phones, the host runs it from a phone, a TV shows the big screen, and admins make rooms in the admin portal at `/admin`. One server and one web app serve all of it. `docs/public-launch-plan.md` has where it is headed and every decision made so far.

## Read before you change anything

| You are about to | Read |
| --- | --- |
| Write or change any code | `docs/coding-standards.md` (skill: **coding-standards**) |
| Build or change any UI | `docs/design-system.md` and `docs/design-guidelines.md` (skill: **design-system**) |
| Change how a subsystem works | `docs/architecture.md`, the section for that subsystem |
| Touch hosting, auth, the database, AI keys, or background jobs | `docs/public-launch-plan.md` |
| Add or change user-facing text | `docs/i18n.md` |

## Layout

| Path | What it is |
| --- | --- |
| `packages/shared` | The contract: zod schemas, the `routes` and `adminRoutes` tables, the live show state machine, scoring. Runs in browsers and on the server. |
| `packages/db` | The SQLite schema (Drizzle on better-sqlite3), migrations, `openDb`. The server only. |
| `apps/server` | The Fastify server: the game API, the admin portal API (`src/portal/`, under `/api/admin/`), Socket.IO, uploads, AI clients. It serves the built web app. |
| `apps/web` | The React app: the TV, the phones, the host pages (`src/pages/host/`, at `/host`), and the admin portal (`src/pages/portal/`, at `/admin`). Holds the UI kit in `src/ui/`. |
| `apps/server/game-templates` | The game library, one JSON file per game. |

## Commands

| Command | What it does |
| --- | --- |
| `just check` | The gate: format, lint, types, unused code, tests. Must pass before work is done. |
| `just fix` | Apply safe lint fixes and format everything. |
| `just dev` | The dev dashboard: the server and Vite with hot reload, with logs. Open `http://localhost:5173`. |
| `just test` | Every test suite once. |
| `pnpm db:generate` | Write a migration after a change to `packages/db/src/schema.ts`. |
| `just` | Every other recipe. Use a recipe when one exists, not the pnpm script under it. |

## Rules for every agent

1. **Stay in scope.** Change only what the task needs. Report anything else you notice instead of fixing it in the same change.
2. **Pass the gate.** Run `just check` before you say you are done, and quote its result. A failing gate is never "unrelated"; say exactly which step failed and why.
3. **Never weaken a check to get through it.** Don't edit `eslint-suppressions.json`, don't add `eslint-disable`, `@ts-ignore`, or `@ts-expect-error`, and don't loosen `eslint.config.js`, `knip.json`, `.prettierrc.json`, or a `tsconfig` without asking the user.
4. **Prove it.** For a user-visible change, run the app (`just dev`) and use the change on the screen it affects: TV, phone, host remote, or admin portal. Tests alone don't prove UI.
5. **Keep docs true.** A change that makes a doc wrong fixes the doc in the same change. A change that moves an item in `docs/public-launch-plan.md` updates the plan too.
6. **Ask before** adding a dependency, changing the database schema, changing a route in `packages/shared`, or changing how secrets are sealed (`apps/server/src/secrets.ts`).
7. **Secrets** never go in code, tests, logs, or commits. Never read `.env`, `.env.production`, or `DATA_DIR/secret.key` into a transcript.

## When several agents work at once

- Each agent works in its own git worktree on its own branch. Never let two agents edit the same checkout.
- Changes to `packages/shared`, `packages/db/src/schema.ts`, `pnpm-lock.yaml`, `eslint.config.js`, or a migration ripple through every app. Only one agent at a time changes them, and that change lands before others build on it.
- Split work along seams: the server and the web app are safe in parallel; two agents in the same app need disjoint files.
- Rebase on the latest main and rerun `just check` before handing work back.
