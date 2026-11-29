---
name: design-system
description: PartyHQ's visual design system and UI rules. Use before building, changing, restyling, or reviewing any UI in apps/web (phone pages, the host remote under /host, the TV stage and PixiJS scenes, the admin portal under /admin), including any change to className, colours, layout, icons, motion, the brand mark, themes, or components under apps/web/src/ui.
---

# PartyHQ design system

Two docs hold the detail. `docs/design-system.md` is the reference: every token, component, surface, and measured count. `docs/design-guidelines.md` explains the principles, gives the full rule list and the ship checklist, and ends with **Known drift**, the places that already break the rules. Read the sections that cover your change before you write it. Do not copy a pattern from a file listed in Known drift.

## Where things live

- Tokens: the `@theme` block in `apps/web/src/app.css` (colours, fonts, `shadow-hard*`, `animate-*`), the `--sky-*` defaults in its `:root`, and the utilities `ink-outline`, `ink-outline-thin`, `backdrop-sky`, `backdrop-lines`, `backdrop-dots`, `sunburst`, `shimmer`, `safe-bottom`, `no-scrollbar`, and the `short:` variant.
- Components: `apps/web/src/ui/`. These are `Button`, `LinkButton`, `Panel`, `Chip`, `SectionTitle`, `Field`, `ChoiceField`, `HelpField`, `TextInput`, `TextArea`, `Select`, `Segmented`, `ErrorNote`, `Sheet`, `useConfirm`, `Loading`, `Empty`, `Avatar`, `TeamBadge`, `TimerPill`, `FileDrop`, `FloatingSave`, `SectionNav`, `SearchField`, `PinPad`, `EmojiField`, `SongPicker`, `LanguagePicker`, `QrCode`, `Backdrop`, `BrandMark`, `WordmarkLook`, `Wordmark`, and `cn`.
- Looks: `apps/web/src/ui/looks.ts` (`PARTY_HQ`, `PARTY`, `THANKSGIVING`, `XMAS`, `TOKENS`, `useApplyTheme`) and `apps/web/src/ui/theme.ts` (`useThemeLook`).
- Colours for PixiJS and inline maths: `apps/web/src/lib/color.ts` (`INK`, `CREAM`, `lighten`, `darken`, `textOn`, `contrast`). Team colours: `TEAM_COLORS` in `packages/shared/src/models.ts`.
- The live show: `apps/web/src/stage/Stage.tsx`. One view per phase in `stage/views/`, and each takes `tv`.
- The admin portal: `apps/web/src/pages/portal/`, dressed by `brand.tsx`.

## Non-negotiable rules

0. **PartyHQ's brand never moves.** Screens that belong to the product, not a party (the admin portal, the setup wizard, the login page before sign-in), show `BrandMark` from `apps/web/src/ui/BrandMark.tsx`: the mark (`apps/web/src/assets/party-hq.svg`) and "PartyHQ" (one word) in white with `ink-outline`, on one line. Never animate it, recolour its letters, or translate the name. Those screens wear the `PARTY_HQ` look: a blue-to-purple sky (`#1c6fcf` to `#7b4bd6`), still scan lines (`pattern: 'lines'`), nothing falling (`particles: null`). **The admin portal always wears `PARTY_HQ` (`LOOK` in `pages/portal/brand.tsx`) and never a room's theme**, even on a room's page. Room themes keep the wobbling `WordmarkLook` title and something falling: Thanksgiving, Christmas, and custom on drifting dots with leaves, snow, or sparkles, and Party, the default, which is the brand dressed for a party (`PARTY`: its sky, scan lines, and mark, floating as the mascot, with falling sparkles). `Wordmark` knows `PARTY_HQ` by identity, so `PARTY` must stay a separate object. After changing the mark, run `just render-icons`.
1. **Pick the surface first.** On the TV, size in vmin, put no controls after the splash, and keep text at 2vmin or larger. On a phone or the portal, size in rem with Tailwind steps and keep controls at least `min-h-12`. A stage view branches on `tv` from `ViewProps`.
2. **No raw colours.** Use the named utilities (`bg-paper`, `text-ink-soft`, `border-ink`). Hex is allowed only in `ui/looks.ts`, `lib/color.ts`, the constants at the top of a scene in `stage/scenes/`, `#000` in a mask or a QR code, and third-party brand marks. Never use Tailwind's palette scale (`red-500`).
3. **Colour carries meaning.** `go` (leaf) starts or saves. `danger` (cranberry) deletes or resets. `grape` asks the AI to make something. Never add cranberry or leaf to `TOKENS`. A team colour comes from data: `style={{ background: team.color, color: textOn(team.color) }}`.
4. **Text on the sky needs an outline.** `text-cream`, `text-gold`, `text-leaf`, and `text-white` over the backdrop always carry `ink-outline` or `ink-outline-thin`. Never use `text-leaf` for text on paper or cream, because it measures 2.3:1 or less.
5. **Use the kit.** Use `Button` or `LinkButton` for every pill action, `Panel` for a card, `Field` around every input, `ErrorNote` for errors, and `useConfirm` before anything destructive. A raw `<button>` is only for a toggle tile or a list row. It needs `type="button"`, a state (`aria-pressed`, `role="radio"`, `role="checkbox"`, `aria-expanded`) or an `aria-label`, `min-h-12`, and the tile look: selected `border-ink bg-gold shadow-hard-sm`, unselected `border-ink/25 bg-paper`, and pressed `active:translate-y-[2px] active:shadow-none`.
6. **The sticker look.** Outline with `border-ink` (`border-[3px]`, `border-[2.5px]`, or `border-2`). Use `shadow-hard-sm`, `shadow-hard`, or `shadow-hard-lg`, never a blurred shadow and never a hand-written `shadow-[0_6px_0_0_…]`. Use `rounded-full` for pills and `rounded-2xl` for controls, and never copy `Panel`'s `rounded-[1.75rem]`.
7. **Type roles.** `h1` to `h3` already use the display font (Lilita One). Use `font-display` for labels, buttons, and chips, and Fredoka (the default) for sentences. Use `font-semibold` for emphasis. On phones, never write an arbitrary size such as `text-[1.7rem]`.
8. **Words come from catalogs.** Get every string from `useT()`, as `docs/i18n.md` describes; the portal's live under `t.portal`. Mark text that is not language with `// i18n-ignore`. `just test` checks the labels.
9. **Right to left.** Use logical classes (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`), never `ml-`, `mr-`, `pl-`, or `pr-`, and in inline styles use `marginInlineStart` and `insetInlineStart`. Flip directional icons, back arrows included, with `rtl:-scale-x-100`. Give flex children with names or labels `min-w-0`, plus `truncate`, `line-clamp-2`, or `break-words`.
10. **Icons.** Import them from `lucide-react` only. Always set `strokeWidth`, usually 2.75 or 3 (4 for a check mark). Give every icon-only button an `aria-label` from the catalog.
11. **Layers.** Use only `-z-10`, `z-10`, `z-20`, `z-30` (floating on the page), `z-40` (the phone tab bar), `z-50` (sheets and takeovers), and `z-[60]` (reactions and confetti).
12. **Motion.** Let `Button` handle press feedback. Reuse an existing spring: `Sheet`'s 380/34 for settling and 260/20 for a bouncy entrance. Use the `animate-*` utilities for loops. Never put information only in motion, because reduced motion removes it. Keep the global `:focus-visible` outline, and never add `outline-none`.
13. **The portal stays out of the game.** It never imports `theme.ts`, `homeScreen.ts`, `Wordmark.tsx`, `misc.tsx`, or `api/queries.ts`, because they read the game's session and the room's theme. It uses `brand.tsx`'s `Loading` and `Title`.
14. **Phones stay light.** Never load PixiJS, the emoji picker, or host-only code on a guest's phone. Use `Scene` (lazy) on the TV, `PhoneLineup` on phones, and `React.lazy` for heavy panels.

Most of rules 2, 6, 7, 9, 10, 11, and 12 are checked by `partyhq/design-tokens` and the import rules in `just check`. The rest you check by reading your diff.

## Check it on screen

Tests and lint do not show you a layout. Before you call UI work done:

1. Run `just dev` and open `http://localhost:5173` (the game) or `http://localhost:5173/admin` (the portal).
   If a page goes blank after a scripted edit (the format hook or Prettier rewrote files while Vite was running), Vite may be serving an empty module: `curl` each changed module from `:5173` and `touch` any that come back empty.
2. Look at the screen at 390px wide for a phone or the host remote, and at 1920 by 1080 for `/tv`.
3. Switch the language to German, Arabic, and Japanese (the phone's settings, the login page, or the portal header) and look again.
4. For a room's screens, switch the theme in the host's Settings between Party, Thanksgiving, and Christmas. For the portal and the login page, confirm the PartyHQ look and the still `BrandMark`.
5. Turn on reduced motion (the OS setting, or the browser's rendering emulation) and confirm nothing is lost.
6. Tab through the screen with a keyboard and confirm the focus outline shows on every control.

Then work through "Before you ship UI" in `docs/design-guidelines.md`. If you fixed an item from Known drift, delete its row in the same change. If you found a new one you did not fix, add a row.
