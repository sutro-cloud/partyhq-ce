---
name: coding-standards
description: PartyHQ's coding rules and quality gate. Use before writing, changing, refactoring, or reviewing any code in this repository (apps/server, apps/web, packages/shared, packages/db, scripts, configs), and before declaring any code task done.
---

# PartyHQ coding standards

The full rules and the reason for each are in `docs/coding-standards.md`. Read the sections that cover the code you are touching before you change it. This page is the short version you keep in mind while working.

## Done means `just check` passes

Run `just check` before you say a task is done, and report its result. It runs Prettier, ESLint (type-aware, plus `partyhq/design-tokens`), `tsc`, knip, and every test suite. If it fails, the task isn't done. Fix the cause, never the gate.

- `just fix` formats every file and applies safe lint fixes. `just lint` and `just knip` run one step.
- The project hook formats and lints each file you edit and shows you the errors that remain. Fix them before you move on.
- Never edit `eslint-suppressions.json`, and never run `eslint --suppress-all` or `--suppress-rule`. Existing violations are grandfathered there; new code must pass every rule. After fixing old violations, run `just lint-prune`.
- Never add an `eslint-disable`, `@ts-ignore`, or `@ts-expect-error` without asking the user first. When one is agreed, it names the rule and gives the reason after `--`.
- Never turn off or weaken a rule in `eslint.config.js`, `knip.json`, `.prettierrc.json`, or a `tsconfig` to get a change through. Propose it to the user with the reason.

## Rules to apply while you write

1. **Boundaries.** `packages/shared` imports no Node built-ins, no `@playgiving/db`, and no app. The web app never imports the database, the server, or Node built-ins. Lint enforces these. The admin portal (`apps/web/src/pages/portal/`) never uses the game's `api/queries.ts`, session, or theme hooks.
2. **Contract first.** A new endpoint starts as an entry in `routes` (`packages/shared/src/api.ts`) or `adminRoutes` (`packages/shared/src/adminApi.ts`) with zod schemas for body and response. Types are `z.infer` of the schemas. Never write a path string twice.
3. **Parse at the boundary, trust inside.** No `any` and no new `!` assertions. Use `unknown`, then parse. Use the branded ids from `packages/shared/src/ids.ts`. Map rows to responses (`apps/server/src/db/mappers.ts`); never return a row.
4. **Model the domain.** Use `type`, not `interface`. Use discriminated unions over piles of optional fields. Pure domain logic goes in `packages/shared` with its own tests.
5. **Room scoping.** Every server query on room data filters by the request's room (`Ctx.roomId`); every portal query by the signed-in account. After a write, call `realtime.changed(roomId, entity)`. The socket never carries the data.
6. **AI and secrets.** A room's AI comes from its owner's keys through `roomAi` (`apps/server/src/ai.ts`). AI keys and Wi-Fi are sealed with `apps/server/src/secrets.ts`. Never read a key from the environment, log it, or store it in the clear.
7. **User-facing text.** Every label comes from the i18n catalogs (`docs/i18n.md`), the portal's from the `portal` namespace. Server refusals are `HttpError(status, msg('key'))`. Never an English string.
8. **Async.** Await or return every promise. In tests, `await app.stop()`.
9. **React.** Call every hook before any early return. Read through `apps/web/src/api/queries.ts` (or `portal/api.ts`), write with `useApi`. Build UI with the **design-system** skill.
10. **Tests.** Test behavior through routes (`startTestApp` in `apps/server/src/test-helpers.ts`) or pure functions. Fake AI with `startTestApp`'s options or a `makeAi`; tests never use the network. A bug fix brings a test that fails without it.
11. **Size and comments.** Files stay under 800 lines. Comments say why, not what. Delete dead code.
12. **Schema.** Ask before changing `packages/db/src/schema.ts`. Then run `pnpm db:generate`, and never edit an applied migration.

## Before you finish

- `just check` passes, and you say so with the output's summary line.
- You exercised the change on the real surface when it is user-visible (`just dev`, then the TV, a phone, the host remote, or `/admin`), not only through tests.
- The docs are still true. If the change makes `docs/architecture.md`, the README, `docs/i18n.md`, or the design docs untrue, fix them in the same change. If it moves an item in `docs/public-launch-plan.md` (a status row, a decision, a phase), update the plan.
- The change stays inside the task. Anything else you noticed goes in your report, not your diff.
