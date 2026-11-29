# Designing UI for PartyHQ

This page explains the choices behind PartyHQ's look and turns them into rules you can apply when you build or change a screen. The tokens, components, and measurements it refers to are listed in `docs/design-system.md`. The last section, [Known drift](#known-drift), lists the places where the code breaks these rules today.

## What the existing UI is built on

Each principle below is read from the code, with the evidence that shows it.

### Everything is a sticker

A surface is a solid fill inside a thick ink outline, with a hard ink shadow straight below it and no blur. Classes in `border-ink` appear about 300 times. The three shadow tokens in `app.css` (`shadow-hard-sm`, `shadow-hard`, `shadow-hard-lg`) are all solid ink offsets. Only three shadows in the app blur, and all three sit on photos or on the tour's phone mock-up rather than on UI. A `Button` sits on its shadow and presses down into it (`active:translate-y-[calc(var(--drop)-1px)]`), so a tap feels like pushing a sticker flat. Text over the sky gets the same treatment from `ink-outline`. This one look is why a cranberry button, a cream panel, and a gold chip read as one family under any theme.

### The sky is the canvas

`Root` in `router.tsx` draws the `Backdrop` behind every game page, and the portal's `Brand` does the same. Pages put cream `Panel` cards on the sky and float their titles over it as outlined cream text (`SectionTitle`). No page paints a background of its own. Only the full-screen video takeovers cover the sky, with ink or black. The look changes the sky, so a screen that respects this rule changes with the theme for free.

### PartyHQ's own screens and a party's screens look different on purpose

The admin portal, the setup wizard, and the login page belong to the product, so they wear `PARTY_HQ`: a blue-to-purple sky with still scan lines, nothing falling, and the still `BrandMark`. A room's screens belong to the party, so they wear its theme: a party, warm, or wintry sky, falling sparkles, leaves, or snow, and the party's title in wobbling letters (`WordmarkLook`). The default Party theme borrows the brand's sky, scan lines, and mark, and still moves like a party: sparkles fall, the title wobbles, and the mark floats beside it. `Wordmark` switches between the two on the look alone (`PARTY_HQ` by identity). A host can tell at a glance whether they are managing PartyHQ or inside a party.

### One show, two scales

The TV and the phones render the same `Stage` tree. `Stage.tsx` says why: "One tree for every screen, so the TV and the phones can never disagree about what a phase shows." The `tv` prop on `ViewProps` switches each view between vmin sizes that fill a TV and rem sizes that sit in a phone's page flow. Ten stage files branch on it, and 434 class values are in vmin. A new phase view is one component with two branches, not two components.

### Colour means something, and a theme cannot change the meaning

`looks.ts` themes five named colours and leaves cranberry and leaf alone, "because they mean danger and go", and a theme must never turn a delete button green. The code keeps a third meaning by convention. The `grape` button appears on the AI features: making a character, drawing a custom theme, and filming a super celebration. Gold marks what is selected or yours, such as a picked tile, the active portal tab, or the `ring-gold` around your team on the leaderboard.

### The app's words and the host's words are different text

The app's words come from typed catalogs (`useT()`), and `apps/web/scripts/check-labels.ts` fails the tests when a word is typed into JSX. The host's words (the party title, game names, team names) arrive in any script. `WordmarkLook` takes the title's direction from its own first letter, not from the page, and the game editor sets `lang` and `dir` on a translation's fields. Never translate the host's text in a component, and never type the app's text into one. PartyHQ's name is neither: it is a brand, written the same in every language.

### Layouts stretch for ten languages

German runs long, Japanese and Chinese have no spaces, Arabic runs right to left, and five of the ten languages fall back to system fonts because Lilita One and Fredoka have no glyphs for them. The code plans for this. `min-w-0` appears 69 times and `truncate` 49 times. Logical classes (`ps-`, `pe-`, `ms-`, `start-`, `end-`, `text-start`) appear about 110 times, and no `ml-`, `mr-`, `pl-`, or `pr-` class appears at all. `WordmarkLook` lets unspaced scripts wrap between any two characters and keeps joined scripts whole.

### Thumbs first

On a phone, every kit control is at least 48px tall. The main navigation is a bottom tab bar within reach of a thumb, and it pads itself above the home bar (`safe-bottom`). `PinPad` keeps the phone keyboard down (`inputMode="none"`) so its own large keys are what people tap. `FloatingSave` keeps a long form's save button above the tab bar while there are changes, wherever the host has scrolled.

### A screen nobody touches

After the splash, nobody touches the TV. The cursor hides after 3 seconds (`CURSOR_IDLE_MS` in `Tv.tsx`). Instructions longer than their card scroll themselves at reading pace (`useAutoScroll`). The lobby measures its cards in vmin and picks the largest faces that fit every player (`fitRoster` in `views/Lobby.tsx`). Text on the TV is 2vmin (22px at 1080p) or larger because it is read from a sofa.

### Every byte goes to the screen that shows it

Host pages are one lazy chunk that guests never download, and the admin portal is another (`router.tsx`). PixiJS is its own chunk, loaded only by the TV views and the game editor (`Scene.tsx`), and phones show `PhoneLineup` instead. The full emoji picker loads only when someone opens it (`EmojiField.tsx`). A design that needs a heavy library on every phone needs a strong reason.

### Motion is for fun, and it can be turned off

Springs make cards arrive with a bounce and buttons squash on a tap. None of it carries information that is not also on screen. `MotionConfig reducedMotion="user"` and the reduced-motion rule in `app.css` turn it down when the device asks. The PixiJS scenes are the exception today. They do not read the setting.

## Start from the surface

Decide which surface the screen is for before you choose any class. The surfaces differ in unit, input, and distance. `docs/design-system.md` has the full table.

- **The TV.** Size everything in vmin. Use `min(Xvmin, Yvw)` for anything that must also fit a portrait screen. Put no control on it after the splash, because nobody will touch it. Let long text scroll itself with `useAutoScroll` and `AUTO_SCROLL_MASK`. Keep body text at 2vmin or more and phase titles near `text-[11vmin]`. Only the TV plays sound and draws PixiJS scenes.
- **A phone.** Size in rem with Tailwind's steps. Start a page with `mx-auto flex max-w-2xl flex-col gap-4`, a `SectionTitle` at `text-4xl`, and `Panel` cards. Keep `pb-28` from `PhoneShell` so content clears the tab bar. Design for 390px wide first, then add `sm:` for a bigger screen.
- **The host remote.** It is a phone held by someone who is also talking to a room. During a game it is one column (`max-w-md`) with big tiles for the actions of the moment, and every destructive action waits behind `useConfirm`.
- **The admin portal.** It runs on a desktop and on a phone. It always wears `PARTY_HQ` through `LOOK` in `pages/portal/brand.tsx`, never a room's theme, even while it shows that room. It reuses the game's kit, so its controls look like the game's.
- **A stage view** that runs on both the TV and phones takes `tv` from `ViewProps` and branches its classes, as `views/Results.tsx` does.

## Rules

Each rule is a command you can check by reading the diff. A rule marked "(lint)" is checked by `just check`: the `partyhq/design-tokens` rule in `scripts/eslint/design-tokens.js`, or the import rules in `eslint.config.js`. Existing violations are grandfathered in `eslint-suppressions.json`, so new code must pass. A rule marked "(not linted yet)" could be checked mechanically but has no check yet; adding one is welcome.

### The brand

- Show `BrandMark` on screens that belong to PartyHQ rather than to a party: the portal's header (`Shell`), its sign-in and setup pages (`Title`), and the game before sign-in (through `Wordmark`). Never show a room's `WordmarkLook` there.
- Keep `BrandMark` as it is: the mark from `apps/web/src/assets/party-hq.svg` and "PartyHQ" in white with `ink-outline`, on one line, left to right. Never animate it, float it, recolour its letters, split the name into two words, or translate it.
- Size `BrandMark` with a text class on `className`, as `Shell` does with `text-2xl sm:text-3xl`. Don't set the image's height separately.
- The admin portal always wears `PARTY_HQ`. Never call `useThemeLook` or `useApplyTheme` with a room's look in the portal, and never import `theme.ts`, `homeScreen.ts`, `Wordmark.tsx`, `misc.tsx`, or `api/queries.ts` there: they read the game's session and the room's theme. (not linted yet)
- After changing the mark, run `just render-icons` and commit the files it writes in `apps/web/public/`.

### Colour

- Use the named colour utilities from `app.css` (`bg-paper`, `text-ink-soft`, `border-ink`). Do not write a hex, `rgb()`, or `hsl()` colour in a component. (lint: hex only, not `rgb()` or `hsl()`)
- Hex colours are allowed only in `ui/looks.ts` (theme palettes), `lib/color.ts` (`INK` and `CREAM`), the constants at the top of a PixiJS scene in `stage/scenes/`, `#000` in a CSS mask (`stage/useAutoScroll.ts`) or the QR code (`ui/QrCode.tsx`), and a third party's brand mark.
- Do not use Tailwind's palette (`red-500`, `slate-200`). Use `white` and `black` only for text on `bg-cranberry` or `bg-grape`, the `BrandMark` name, a photo or video frame, or a QR code. (lint: the palette scale, not the `white` and `black` cases)
- Colour a team with its data: `style={{ background: team.color, color: textOn(team.color) }}`. Use `NEUTRAL_RING`'s oat for "no team".
- In PixiJS, use `INK` and `CREAM` from `lib/color.ts`, and derive shades with `lighten` and `darken`.
- Pick a button colour by meaning. Use `go` to start or save, `danger` to delete, reset, or sign out, `grape` to ask the AI to make something, and `plain` for everything secondary. Leave `primary` (the default) for the main action of a screen that is none of those.
- Keep `--color-cranberry` and `--color-leaf` out of `TOKENS` in `looks.ts`. A theme must not change danger and go.
- Put `text-cream`, `text-gold`, `text-leaf`, or `text-white` on the sky only together with `ink-outline` or `ink-outline-thin`. (not linted yet)
- Do not use `text-leaf` for text on paper or cream. It measures 2.3:1 or less. Show success with ink text and a check mark, or a `bg-leaf` chip with ink text.
- Use `text-pumpkin-deep` only for display-font titles. It measures 3.4:1 on cream, which is enough only for large text.
- To add a colour, add it to `@theme` in `app.css`. If a theme should change it, also add it to `TOKENS`, to `ThemePalette` in `packages/shared/src/theme.ts`, to `THANKSGIVING`, `XMAS`, and `PARTY_HQ` (which `PARTY` shares), to `paletteFromHues` in `apps/server/src/theme/palette.ts`, and decide whether a host may change it (`ThemeColorOverrides` and `withColorOverrides`).

### Type

- Let `h1`, `h2`, and `h3` take the display font from `app.css`. Do not add `font-display` to a heading.
- Use the display font for labels, buttons, tabs, chips, and numbers in pills. Use Fredoka (the default) for sentences.
- Use weight 500 (inherited) for body text, `font-semibold` for emphasis, and `font-bold` only for a value or a name inside a sentence. Lilita One has one weight, so a weight class on display text does nothing.
- On phones and the admin portal, use Tailwind's size steps (`text-sm` to `text-7xl`). Do not write `text-[1.7rem]` or `text-[12px]`. (lint)
- On the TV, size text in vmin. Copy a size from a neighbouring view before you make a new one.
- Use `tabular-nums` for a number that changes in place, and `TimerPill` for a clock.
- Do not carry meaning with `uppercase` or letter-spacing. Most of the ten scripts have no capitals.

### Layout and shape

- Make every control at least `min-h-12` on a phone.
- Use logical classes: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-s`, `rounded-e`. In an inline style, use `marginInlineStart` and `insetInlineStart`. Use a physical side only when the side is physical, such as a character's left arm or a coordinate measured from the screen, and mark it with `ltr:` or `rtl:` when it must differ by direction. (lint: class names, not inline styles)
- Flip an icon that points along the reading direction with `rtl:-scale-x-100`.
- Give every flex child that holds a name or a translated label `min-w-0`, and choose how it overflows: `truncate`, `line-clamp-2`, or `break-words`.
- Pad anything fixed to the bottom of a phone with `safe-bottom`.
- Use only the layers in the design system's layer table (`-z-10`, `z-10`, `z-20`, `z-30`, `z-40`, `z-50`, `z-[60]`). (lint)
- Use `rounded-full` for pills, `rounded-2xl` for controls and tiles, and `Panel` for cards. Do not copy `rounded-[1.75rem]` outside `apps/web/src/ui/`. (lint)
- Outline with `border-ink` at `border-[3px]` for surfaces and controls, `border-[2.5px]` for small controls, and `border-2` for chips.
- Use `shadow-hard-sm`, `shadow-hard`, or `shadow-hard-lg` on phones and the admin portal. Do not write `shadow-[0_6px_0_0_var(--color-ink)]` by hand, and do not add a blurred shadow to UI. (lint)

### Components

- Use `Button` or `LinkButton` for every pill-shaped action.
- Use `Panel` for a card, `Chip` for a small fact, and `SectionTitle` for a title on the sky.
- Wrap every input in `Field`, `ChoiceField`, or `HelpField`, and use `TextInput`, `TextArea`, `Select`, `Segmented`, `SearchField`, `PinPad`, `EmojiField`, `FileDrop`, or `LanguagePicker` inside it. (not linted yet)
- Show a failed request with `ErrorNote`, a pending one with `Loading` (`brand.tsx`'s in the portal), and an empty list with `Empty`.
- Ask before anything destructive with `useConfirm` and `variant: 'danger'`. Use `Sheet` for any other dialog.
- Write a raw `<button>` only for a toggle tile or a list row that `Button` cannot express. It must have `type="button"`, a state (`aria-pressed`, `role="radio"` with `aria-checked`, `role="checkbox"`, or `aria-expanded`) or an `aria-label`, and at least `min-h-12`. It uses the tile look: selected `border-ink bg-gold shadow-hard-sm`, unselected `border-ink/25 bg-paper`, and pressed `active:translate-y-[2px] active:shadow-none`. (not linted yet)
- When you write the third copy of the same markup, move it into `apps/web/src/ui/` and replace the other two.
- Merge classes with `cn`, and put the caller's `className` last so it can override the component's defaults.

### Icons and illustration

- Import icons from `lucide-react` only. (lint)
- Set `strokeWidth` on every icon. Use 2.75 or 3, and 4 only for a check mark. (not linted yet)
- Size an icon with the text beside it: `size-4` in a `sm` button, `size-5` in a `md` button or an input, and `size-6` or `size-7` in a `lg` button or a tab.
- Give an icon-only button an `aria-label` from the catalog.
- Use an emoji as an illustration where the data has one (a team, a game, a reaction) and in `Empty`. Put a decorative emoji in a `span` with `aria-hidden`.
- Draw new artwork as flat fills with ink outlines. In a PixiJS scene, keep the scene's own colours as named constants at the top of its file and stroke shapes with `INK`.

### Motion

- Let `Button` handle press feedback. For a hand-built tile, use `whileTap={{ scale: 0.97 }}` or the `active:` press classes.
- Reuse a spring that is already in the code. Use `Sheet`'s `{ type: 'spring', stiffness: 380, damping: 34 }` for something that moves into place, and `{ stiffness: 260, damping: 20 }` (the portal's room cards) for a card that arrives with a bounce.
- Use the `animate-*` utilities from `app.css` for a repeating animation, so the reduced-motion rule stops it.
- Do not put information only in motion. With reduced motion, the animation is gone.
- Keep PartyHQ's own screens still: no falling particles and no wobble. Motion belongs to the party.

### Words

- Take every word from the catalog with `useT()`, as `docs/i18n.md` describes. In the portal, use the `portal` namespace (`t.portal.…`). Use a function for text with values, `Interpolate` for rich text, and `plural` for counts.
- Mark text that is not language (an emoji, a code, a sample address) with `// i18n-ignore` on its line.
- Show the host's content as written. When you show it in another language, set `lang` and `dir` on its element.
- Before you finish, look at the screen in German (the longest), Arabic (right to left, system font), and Japanese (no spaces).

### Accessibility

- Keep the global `:focus-visible` outline. Do not add `outline-none` or `focus:outline-none`. (lint) If the focus lands on a hidden input, move the outline to the visible box with `peer-focus-visible:` or `has-[:focus-visible]:`, as `PinPad` and `FileDrop` do.
- Give every `img` an `alt`, empty when the image is decorative.
- Use `Sheet` for dialogs, so focus, Escape, and the `dialog` role come with it.
- Pick text and fill pairs from the contrast table in the design system. Stay at 4.5:1 or more for body text.

## Before you ship UI

- [ ] The screen fits its surface. The TV uses vmin and has no controls. A phone uses rem and thumb-sized controls.
- [ ] PartyHQ's own screens show `BrandMark` on the `PARTY_HQ` look; a room's screens show its theme.
- [ ] Every colour is a named utility, and no hex is new outside the allowed files.
- [ ] Danger is `danger`, starting or saving is `go`, and an AI action is `grape`.
- [ ] Every button is `Button` or `LinkButton`, or a tile that follows the raw-button rule.
- [ ] Every input sits in a `Field`.
- [ ] Every word comes from the catalog, and `pnpm --filter @playgiving/web test` passes.
- [ ] The layout uses logical classes and holds up in German, Arabic, and Japanese.
- [ ] Controls are at least 48px tall on a phone, and nothing hides under the tab bar or the home bar.
- [ ] Every icon is from `lucide-react` with a `strokeWidth`, and every icon-only button has an `aria-label`.
- [ ] The screen works with reduced motion turned on.
- [ ] You looked at it under Party, Thanksgiving, and Christmas, and with a blue custom theme if it uses `primary`, `highlight`, or `panel` as a fill.
- [ ] You tabbed through it with a keyboard and saw the focus outline on every control.

## Known drift

These are the places where the code breaks its own rules, measured on 2026-11-28. Line numbers can move when files are reformatted, so each entry also quotes the code to search for. Nothing here has been fixed. When you fix a row, delete it in the same change; when you find a new one you don't fix, add it.

### Raw hex colours

| Where | Code | Instead |
| --- | --- | --- |
| `apps/web/src/pages/host/Teams.tsx:315` | `tint="#fff5e1"` | `CREAM` from `lib/color.ts` |
| `apps/web/src/pages/host/ThemePicker.tsx:31` | `repeating-linear-gradient(45deg, #f3e2c3 0 12px, #fff5e1 12px 24px)` | `var(--color-oat)` and `var(--color-cream)` |
| `apps/web/src/pages/host/ThemePicker.tsx:34` | `drop-shadow-[0_3px_0_#2a1438]` | `var(--color-ink)` |
| `apps/web/src/ui/WordmarkLook.tsx:47` | `drop-shadow-[0_0.06em_0_#2a1438]` | `var(--color-ink)` |
| `apps/web/src/ui/Backdrop.tsx:24`, `:25`, `:24` | `stroke="#2a1438"` on the leaf and the sparkle | `var(--color-ink)` |
| `apps/web/src/ui/theme.ts:28` | `'#fff5e1'` in the custom theme's letters | `CREAM` |
| `apps/web/src/ui/Avatar.tsx:12`, `apps/web/src/stage/ReactionLayer.tsx:89`, `apps/web/src/stage/SceneCanvas.tsx:83` | `'#f3e2c3'` written three times as the colour for no team | one exported constant |
| `apps/web/src/stage/views/Tour.tsx:473` | `\|\| '#ff8a3d'` fallback team colour | a value from `TEAM_COLORS` |
| `apps/web/src/stage/cast.ts:30` to `:32` | `'#ff8c42'`, `'#2fa8ff'`, `'#9b5de5'` for the sample cast | `TEAM_COLORS` entries (the values match) |
| `apps/web/src/lib/confetti.ts:3` | `const PARTY_COLORS = [...]`, the kit's default colours | the look's `palette.confetti`; today every celebration throws the same confetti whatever the room's theme |

### One-off sizes and looks

| Where | Code | Problem |
| --- | --- | --- |
| `apps/web/src/pages/GamesGrid.tsx:78`, `apps/web/src/pages/host/PlayerSummary.tsx:50` | `text-[0.65rem]` in an identical count badge | an arbitrary rem size, written twice |
| `apps/web/src/pages/ReactionBar.tsx:66` | `text-[1.75rem]` | an arbitrary rem size |
| `apps/web/src/ui/EmojiPickerPanel.tsx:42` | `text-[1.7rem]` | an arbitrary rem size, close to the one above |
| `apps/web/src/stage/views/Playing.tsx:64` | `text-[8rem]` on the phone countdown | an arbitrary rem size |
| `apps/web/src/stage/views/Tour.tsx:432` | `text-[1.4vmin]` | TV text below 2vmin (15px at 1080p) |
| `apps/web/src/pages/GamesGrid.tsx:31`, `apps/web/src/pages/host/Games.tsx:96` | `rounded-[1.5rem] border-[3px] border-ink bg-cream` | a hand-built panel with a different radius from `Panel` |
| `apps/web/src/pages/GamesGrid.tsx:72`, `apps/web/src/pages/host/PlayerSummary.tsx:44` | unselected tile `border-ink/40` | other tiles use `border-ink/25` |
| `apps/web/src/pages/host/GameEditor.tsx:483` | `accent-[var(--color-pumpkin)]` | the other checkboxes use `accent-pumpkin` |
| `apps/web/src/ui/EmojiPickerPanel.tsx:16` | `focus:outline-none focus-visible:ring-4 focus-visible:ring-gold` | replaces the global focus outline |
| `apps/web/src/app.css:21` | `--color-sky-deep` | defined and themed, used by no class |
| 21 icons, for example `apps/web/src/ui/SearchField.tsx:11`, `apps/web/src/ui/PinPad.tsx:80`, `apps/web/src/pages/AvatarStudio.tsx:42`, and 13 in `apps/web/src/pages/portal/` (`Shell.tsx:41`, `:47`, `:50`, `Rooms.tsx:29`, `:59`, `:74`, `:88`, `Room.tsx:104`, `:150`, `NewRoom.tsx:55`, `:96`, `parts.tsx:36`, `:39`, `:61`) | no `strokeWidth` | they draw at lucide's thinner default of 2 |
| About 40 spring transitions across `stage/views/`, `pages/`, and `ui/` | about 35 different `stiffness` and `damping` pairs | no shared springs |

### Duplicated components

| Where | What | Instead |
| --- | --- | --- |
| `apps/web/src/pages/host/Teams.tsx:98` to `:117` | The mascot picker grid copies `EmojiField`'s ideas grid class for class, and drops its per-emoji `aria-label` | `EmojiField` |
| `apps/web/src/stage/views/Elimination.tsx:63`, `Match.tsx:136`, `Turn.tsx:68` | The same phone card frame (`rounded-[1.75rem] border-[3px] border-ink bg-cream p-3 shadow-hard`) and the same gold game-name pill (`'truncate rounded-full border-ink bg-gold font-display leading-none'`, at `Elimination.tsx:69`, `Match.tsx:142`, `Turn.tsx:74`) | one shared header and frame for game views |
| `apps/web/src/stage/views/Overview.tsx:176`, `:197`, `apps/web/src/stage/views/Results.tsx:142` | The TV card `rounded-[3.5vmin] border-[0.55vmin] border-ink ... shadow-[0_1.1vmin_0_0_var(--color-ink)]` | a TV card in the kit |
| `apps/web/src/pages/Leaderboard.tsx:45`, `apps/web/src/pages/host/Teams.tsx:210`, `apps/web/src/stage/views/Playing.tsx:224`, `Podium.tsx:214`, `TeamTurn.tsx:52` | `rounded-[1.75rem] border-[3px] border-ink ... shadow-hard` copied from `Panel` | `Panel` with a `className` |
| `apps/web/src/pages/host/Remote.tsx:326`, `:808`, `apps/web/src/pages/host/TurnControls.tsx:235`, `apps/web/src/pages/host/EliminationControls.tsx:195`, `apps/web/src/stage/views/Turn.tsx:140`, `apps/web/src/stage/views/Tour.tsx:432` | `font-bold tracking-wide text-ink-soft uppercase`, a small label written six times | one component |
| `apps/web/src/pages/Celebrate.tsx:470`, `apps/web/src/pages/Games.tsx:184`, `apps/web/src/pages/host/GameEditor.tsx:574`, `apps/web/src/pages/host/GameLibrary.tsx:234` | The back link `inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline` with a `ChevronLeft`, written four times | one component, which also flips the chevron |
| `apps/web/src/pages/host/Settings.tsx:159`, `:247`, `apps/web/src/pages/host/PartyPhotos.tsx:75` | A raw checkbox inside `label.flex.rounded-2xl.border-[3px].bg-paper` | a checkbox card in the kit |
| `apps/web/src/pages/portal/brand.tsx:30` and `apps/web/src/ui/misc.tsx:5` | Two `Loading` components, because the kit's reads the room's mascot through `useThemeLook` | a `Loading` that takes the logo as a prop |
| `apps/web/src/pages/portal/Shell.tsx:35` | `account.name.slice(0, 1).toUpperCase()` as an initial in a hand-built circle | `initials` from `lib/text.ts` in an `Avatar`-like badge |

### Inline strings

`apps/web/scripts/check-labels.ts` passes, so no word is typed straight into JSX. These strings pass the check but are still words in one language.

| Where | Code | Problem |
| --- | --- | --- |
| `apps/web/src/pages/portal/NewRoom.tsx:13`, `:14` | `const FIRST = ['gravy', 'pumpkin', ...]` and `SECOND` | room-name suggestions in English, and all Thanksgiving words, for every language and every theme |

### Contrast, direction, and motion

| Where | Code | Problem |
| --- | --- | --- |
| `apps/web/src/pages/portal/AiKeys.tsx:92`, `:165`, `apps/web/src/pages/portal/Room.tsx:64`, `apps/web/src/pages/portal/NewRoom.tsx:41` | `text-leaf` on a cream `Panel` | 2.1:1 |
| `apps/web/src/pages/Celebrate.tsx:499`, `:499` | `font-semibold text-cream` on the sky with no `ink-outline` | low and uneven contrast, depending on the theme's sky behind it |
| `apps/web/src/pages/Celebrate.tsx:470`, `apps/web/src/pages/Games.tsx:184`, `apps/web/src/pages/host/GameEditor.tsx:574`, `apps/web/src/pages/host/GameLibrary.tsx:234`, `apps/web/src/pages/Login.tsx:153`, `apps/web/src/pages/portal/Room.tsx:104`, `apps/web/src/pages/portal/NewRoom.tsx:55` | a back `ChevronLeft` or `ArrowLeft` without `rtl:-scale-x-100` | points the wrong way in Arabic; `pages/MySettings.tsx:94` flips its chevron |
| `apps/web/src/stage/views/Podium.tsx:51` | `marginLeft: i === 0 ? 0 : ...` | a physical margin, so the overlap does not mirror in Arabic (inferred from the CSS, not checked on screen) |
| `apps/web/src/pages/host/ResultsEntry.tsx:120` | `border-grape bg-grape/10` around a tie | grape means an AI action everywhere else |
| `apps/server/src/theme/palette.ts:39` | `primary = hslHex(main!, 0.85, 0.55)` | ink on a custom primary falls to 2.1:1 for blue hues, so custom-theme contrast is not held for blue and violet logos |
| `apps/web/src/stage/scenes/` | no scene reads `prefers-reduced-motion` | the TV animations run at full motion for everyone |
| `apps/web/src/app.css:7` and `:8` | the two font stacks | no glyphs for Russian, Hindi, Arabic, Japanese, or Chinese, so those languages show system fonts |
