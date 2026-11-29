# Design system

This page lists the parts PartyHQ's screens are built from: the tokens in the stylesheet, the components in the UI kit, the four surfaces, the brand, and how themes and accessibility work today. It describes the code as it is. `docs/design-guidelines.md` explains how to use these parts and lists where the code breaks its own rules.

Counts on this page were measured on 2026-11-28 by searching `apps/web/src`, with the translation catalogs (`i18n/messages/`) left out. They show how much a token is used, not a target. Don't update a count by hand when you change one use; re-measure when the picture changes.

## Where the system lives

| File | What it owns |
| --- | --- |
| `apps/web/src/app.css` | Every token: the `@theme` block (fonts, named colours, hard shadows, animations, keyframes), the `--sky-*` defaults, base element styles, the custom utilities, the `short` variant, and the reduced-motion rule. |
| `apps/web/src/ui/` | The UI kit. Every shared component, plus `cn`, the looks, the brand mark, and the theme hooks. |
| `apps/web/src/ui/looks.ts` | The looks (`PARTY`, `THANKSGIVING`, `XMAS`, and PartyHQ's own `PARTY_HQ`), the list of themed tokens (`TOKENS`), and `useApplyTheme`. No data fetching. |
| `apps/web/src/ui/theme.ts` | `useThemeLook`, which picks the look from the session and the room's theme. |
| `apps/web/src/ui/BrandMark.tsx` | PartyHQ's mark and name. |
| `apps/web/src/lib/color.ts` | TypeScript copies of `INK` and `CREAM`, plus `lighten`, `darken`, `textOn`, and `contrast`, for code that cannot read CSS variables (PixiJS, inline styles) and the custom theme's colour editor. |
| `apps/web/src/stage/` | The live show for every screen. `Stage.tsx` holds the phase-to-view table; `views/` holds one view per phase; `scenes/` holds the PixiJS animations. |
| `apps/web/src/pages/portal/brand.tsx` | The admin portal's look (`LOOK`), backdrop, title, and loading state. |
| `packages/shared/src/models.ts` | `TEAM_COLORS`, the eight colours a host picks a team colour from. |
| `packages/shared/src/theme.ts` | The `ThemePalette` schema every look fills, the host's colour overrides for a custom theme (`ThemeColorOverrides`, `withColorOverrides`), `APP_NAME`, and `PARTY_HQ_HOME_SCREEN`. |
| `packages/shared/src/color.ts` | The HSL maths a custom theme's palette is built with, on the server (`paletteFromLogo`) and in the colour editor (`blendColors`, `deepShade`). |
| `apps/server/src/theme/palette.ts` | `paletteFromLogo`, which builds a custom theme's palette from its logo. |
| `apps/web/src/assets/party-hq.svg` | The PartyHQ mark. `just render-icons` (`scripts/render-icons.mjs`) copies it into `apps/web/public/` as the favicon and renders the home screen icons. |

## Colour

### Named colours

The `@theme` block in `apps/web/src/app.css` defines 13 colours. Tailwind turns each into utilities (`bg-ink`, `text-ink`, `border-ink`, and so on). The default values are Thanksgiving's, which PartyHQ's own look shares. The "Themed by" column names the `ThemePalette` key that replaces the colour at runtime; see [Theming](#theming).

| Token | Default | Themed by | Role in the code | Uses |
| --- | --- | --- | --- | --- |
| `--color-ink` | `#2a1438` | no | Every outline, body text, dark fills (`bg-ink` for the selected section chip and the active host tab) | 295 |
| `--color-ink-soft` | `#644d78` | no | Secondary text: hints, captions, unselected labels | 170 |
| `--color-cream` | `#fff5e1` | no | The surface of `Panel` and `Sheet`; display text on the sky (always with `ink-outline`) | 90 |
| `--color-paper` | `#fffdf7` | no | Fills inside a surface: inputs, the `plain` button, list rows, chips | 95 |
| `--color-oat` | `#f3e2c3` | no | Recessed fills: the `Segmented` track, unselected PIN dots, the clear and delete keys, hover on quiet buttons, the neutral avatar ring | 31 |
| `--color-pumpkin` | `#ff7a1a` | `primary` | The `primary` button (the default), the selected `Segmented` option, the active phone tab pill, filled PIN dots | 15 |
| `--color-pumpkin-deep` | `#e25800` | `primaryDeep` | Display-font titles on cream (a game's name, a card's heading) | 9 |
| `--color-gold` | `#ffc93c` | `highlight` | The `gold` button, a selected tile or emoji, the active portal tab, title text on the sky (always with `ink-outline`), `ring-gold` around "your team" | 63 |
| `--color-sky` | `#37b6e9` | `panel` | The `sky` button, icon wells (`FileDrop`), info chips | 9 |
| `--color-sky-deep` | `#1c86cf` | `panelDeep` | Defined and themed, used by no class | 0 |
| `--color-cranberry` | `#d81e5b` | no | The `danger` button, `ErrorNote`, a timer about to run out (`TimerPill hot`), error text | 47 |
| `--color-leaf` | `#4fc24a` | no | The `go` button (start, save, and the default confirm), the "go" of a countdown | 20 |
| `--color-grape` | `#7b4bd6` | no | The `grape` button, used for actions that ask the AI to draw or film something | 9 |

`--color-ink` is also the colour of every hard shadow and of `ink-outline`, so changing it changes every edge in the app.

An unselected tile has a `border-ink/25` or `border-ink/40` border. `bg-ink/60` is the scrim behind a `Sheet`. Dashed `border-ink/40` boxes on paper hold notes and empty slots.

Tailwind's own palette appears only as `white` and `black`. `text-white` sits on `bg-cranberry` or `bg-grape`, and on the sky in `BrandMark` (with `ink-outline`). `bg-white` is the QR code's quiet zone (`QrCode.tsx`) and the Instagram embed's frame (`InstagramEmbed.tsx`), and `bg-white/60` is the drawn finger in the tour (`views/Tour.tsx`). `border-white` frames the drifting photos (`PhotoDrift.tsx`), and `bg-black` backs a full-screen video (`views/Overview.tsx`). No scaled palette colour (`red-500` and the like) is used.

### The sky

The screen background is a four-stop gradient. `:root` in `app.css` sets the defaults to PartyHQ's own sky, so the first paint before the app loads matches the first screen (the login page or the portal).

| Variable | Default (`PARTY_HQ` and Party) | Thanksgiving | Christmas |
| --- | --- | --- | --- |
| `--sky-0` (top) | `#1c6fcf` | `#e8674a` | `#0c2442` |
| `--sky-1` | `#3a63d6` | `#f79a55` | `#1b4a7a` |
| `--sky-2` | `#5b56d7` | `#ffc777` | `#4d86b8` |
| `--sky-3` (horizon) | `#7b4bd6` | `#ffe8b5` | `#d6ecfa` |

The `backdrop-sky` utility draws the gradient with a white glow at the horizon. Over it, `Backdrop` lays one pattern: `backdrop-dots`, drifting with `animate-dots`, for a room's theme, or `backdrop-lines`, still horizontal scan lines, for PartyHQ's own screens. `html` uses `--sky-0` as its background colour, so overscroll shows the top of the sky. `useApplyTheme` also writes `--sky-0`'s value to `<meta name="theme-color">`, which colours the phone's browser bar.

### Colours that live in TypeScript

`apps/web/src/lib/color.ts` exports `INK` (`#2a1438`) and `CREAM` (`#fff5e1`), the same values as `--color-ink` and `--color-cream`. PixiJS scenes and inline style maths use them because they cannot read CSS variables. `lighten(hex, amount)` mixes toward white, `darken(hex, amount)` mixes toward ink, `textOn(hex)` returns ink or white, whichever reads better on a team colour (luminance above 0.42 gets ink), and `contrast(a, b)` is the WCAG 2 ratio of two colours.

`TEAM_COLORS` in `packages/shared/src/models.ts` is `#ff4d4d`, `#2fa8ff`, `#ffc93c`, `#4cd964`, `#9b5de5`, `#ff8c42`, `#ff6fb5`, and `#2ec4b6`. A team's colour is data, so components set it with an inline `style` and pick the text colour with `textOn`: `TeamBadge`, the team buttons on the remote, and the turn header on the TV all do this. A player without a team gets the oat ring (`NEUTRAL_RING` in `Avatar.tsx`).

Each PixiJS scene in `apps/web/src/stage/scenes/` keeps its own set colours (walls, floors, props) as constants at the top of its file, such as `TRACK` and `GRASS` in `race.ts`. They are not tokens and do not follow the theme.

## Typography

### Fonts

| Token | Stack | Package | Loaded in |
| --- | --- | --- | --- |
| `--font-display` | `'Lilita One', 'Fredoka Variable', ui-rounded, system-ui, sans-serif` | `@fontsource/lilita-one` (one weight, 400) | `apps/web/src/main.tsx` |
| `--font-sans` | `'Fredoka Variable', ui-rounded, system-ui, sans-serif` | `@fontsource-variable/fredoka` (weights 300 to 700) | `apps/web/src/main.tsx` |

Lilita One ships Latin and Latin Extended only. Fredoka ships Latin, Latin Extended, and Hebrew. Text in Russian, Hindi, Arabic, Japanese, and Chinese falls through both to `ui-rounded`, then `system-ui`, so five of the ten languages show the device's own fonts.

PixiJS text names the families directly, such as `'Lilita One'` for big marks in `scenes/spotlight.ts` and `scenes/build.ts`.

### Base styles

`@layer base` in `app.css` sets these, so components do not repeat them:

- `html` uses `--font-sans`, `--color-ink`, and `--sky-0` as its background.
- `body` has weight 500, `min-height: 100dvh`, and hides horizontal overflow.
- `h1`, `h2`, and `h3` use `--font-display` at weight 400, `line-height: 1.05`, and `letter-spacing: 0.01em`.
- `button`, `select`, `input`, and `textarea` inherit the font.
- `:focus-visible` draws the focus outline (see [Focus](#focus)).

### Font roles

| Role | Classes | Example |
| --- | --- | --- |
| Page title on the sky | `SectionTitle` with `text-4xl` (`ink-outline text-cream`) | `pages/Leaderboard.tsx`, `pages/portal/Room.tsx` |
| Section title on the sky | `SectionTitle` at its default `text-2xl` | `pages/Home.tsx` |
| Card heading | `h2` or `h3`, `text-2xl` or `text-3xl` | `Sheet` header, `Empty` |
| Field label | `font-display text-lg leading-none` with `ps-1` | `Field`, `ChoiceField`, `HelpField` |
| Button and tab text | `font-display`, `leading-none` | `Button`, the phone tab bar |
| Body | Fredoka at 500, `text-base` or `text-lg` | `useConfirm` body (`text-lg font-semibold text-ink-soft`) |
| Emphasis | `font-semibold` (155 uses); `font-bold` (11 uses) for a value or a name inside a sentence | `ErrorNote` |
| Hint | `text-sm text-ink-soft` | `Field` hint |
| Small capitals label | `text-sm font-bold tracking-wide text-ink-soft uppercase` | the remote's "On the TV now" |
| Numbers that change | `tabular-nums` (30 uses), or `TimerPill`'s per-character slots | `TranslationProgress.tsx`, `TimerPill.tsx` |

`font-display` appears 208 times and `font-sans` 15 times. `font-sans` switches a line back to Fredoka inside a display-font parent.

### Size scale on phones and the admin portal

Tailwind's steps, by use: `text-sm` 122, `text-2xl` 81, `text-lg` 73, `text-xl` 48, `text-3xl` 34, `text-4xl` 24, `text-base` 19, `text-xs` 13, `text-6xl` 8, `text-5xl` 4, `text-7xl` 3.

### Size scale on the TV

TV text is sized in `vmin`, so it fills any screen the same way (1vmin is 10.8px on a 1920 by 1080 TV). There are no named steps. The common sizes are `text-[3vmin]`, `text-[3.4vmin]`, `text-[3.6vmin]`, `text-[2.8vmin]`, `text-[7vmin]`, `text-[9vmin]`, and `text-[11vmin]`. Body text on the TV is 2vmin (22px at 1080p) or larger, except the tour's caption label (`text-[1.4vmin]` in `views/Tour.tsx`). Phase titles are `text-[11vmin]`. Sizes that must also fit a narrow or portrait screen use `min()` against `vw`, as in `text-[min(12vmin,6.5vw)]` on the TV splash.

### Text outlines

| Utility | Defined in | What it does |
| --- | --- | --- |
| `ink-outline` | `app.css` | A round ink outline plus a hard drop under the text, built from 17 text shadows. Thickness is `--ol` (default `0.055em`); a caller can set `[--ol:0.035em]`. 39 uses. |
| `ink-outline-thin` | `app.css` | A thinner outline with a small drop. 13 uses. |

Every `text-gold` (11 uses) carries one of these, and so does every `text-cream` over the sky except two notes in `pages/Celebrate.tsx`.

## Spacing and sizing

Spacing uses Tailwind's 0.25rem steps. Gaps by use: `gap-2` 139, `gap-3` 112, `gap-4` 52, `gap-1.5` 49, `gap-1` 45, `gap-2.5` 35, `gap-0.5` 13, `gap-5` 5. A page stacks its blocks with `gap-4` or `gap-5`. A `Panel` is `p-4`.

| Measure | Value | Where |
| --- | --- | --- |
| Smallest control | `min-h-12` (48px) | `Button size="sm"`, `Segmented` options, emoji tiles |
| Text input and select | `h-13` (52px) | `TextInput`, `Select` |
| Medium button | `min-h-13` | `Button size="md"` |
| Large button | `min-h-16` | `Button size="lg"` |
| Icon button | `size-12` | `Button size="icon"` |
| Phone tab | `min-h-13` | `PhoneShell.tsx` |
| Phone page bottom padding | `pb-28` | `PhoneShell.tsx`, so content clears the tab bar |
| Home bar | `safe-bottom` utility, `max(0.5rem, env(safe-area-inset-bottom))` | the tab bar, `Sheet` body |
| Sticky-bar scroll offset | `SECTION_SCROLL` (`scroll-mt-24`) | `ui/SectionNav.tsx` |

Page widths:

| Container | Width | File |
| --- | --- | --- |
| Phone shell | `max-w-6xl`, `px-4` | `pages/PhoneShell.tsx` |
| Phone tab bar | `max-w-md` | `pages/PhoneShell.tsx` |
| A phone page | `max-w-2xl` (`max-w-xl` for Home) | `pages/Leaderboard.tsx`, `pages/Home.tsx` |
| Host navigation | `max-w-2xl`, five columns | `pages/host/AdminLayout.tsx` |
| Remote while picking a game | `max-w-4xl` | `pages/host/Remote.tsx` |
| Remote during a game | `max-w-md` | `pages/host/Remote.tsx` |
| Sheet | `max-w-lg`, `max-h-[92dvh]` | `ui/Sheet.tsx` |
| Portal shell | `max-w-4xl`, `px-4` | `pages/portal/Shell.tsx` |
| Portal sign-in | `max-w-md` | `pages/portal/SignIn.tsx` |

TV sizes are `vmin` arbitrary values: 434 of them across text, gaps, padding, borders, shadows, and radii. `useBoxVmin` in `stage/useBoxVmin.ts` measures a box in vmin so a view can fit its contents (the lobby's `fitRoster` in `views/Lobby.tsx`). `JoinCard` sizes every length in `em`, so its caller sizes it with one font size.

## Shape

### Radii

| Class | Uses | For |
| --- | --- | --- |
| `rounded-full` | 108 | Buttons, chips, pills, the tab bar, avatars |
| `rounded-2xl` | 78 | Inputs, tiles, notes, keys |
| `rounded-3xl` | 15 | Large tiles on the remote |
| `rounded-xl` | 12 | Thumbnails, emoji cells |
| `rounded-[1.75rem]` | 11 | `Panel`, `Empty`, `SectionNav`, and phone versions of stage cards |
| `rounded-[2rem]` | 2 | `Sheet` (top corners on a phone, all corners from `sm`) |
| `rounded-[1.1rem]` | 2 | The phone tab and its moving pill |

On the TV, radii are in vmin: `rounded-[3vmin]` to `rounded-[5vmin]` for cards.

### Borders

Every outline is `border-ink`. Widths are `border-[3px]` (98 uses) for surfaces and controls, `border-[2.5px]` (39) for small controls and chips, and `border-2` (55) for chips and thumbnails. On the TV, widths are `border-[0.3vmin]` to `border-[0.8vmin]`. `border-dashed` marks a drop target (`FileDrop`), an empty state (`Empty`), or a note.

### Hard shadows

| Token | Value | Uses |
| --- | --- | --- |
| `--shadow-hard-sm` (`shadow-hard-sm`) | `0 3px 0 0 var(--color-ink)` | 48 |
| `--shadow-hard` (`shadow-hard`) | `0 6px 0 0 var(--color-ink)` | 18 |
| `--shadow-hard-lg` (`shadow-hard-lg`) | `0 10px 0 0 var(--color-ink)` | 2 |

All three are defined in `app.css`. A shadow is a solid ink offset straight down with no blur. `cn` in `ui/cn.ts` registers the three names with `tailwind-merge`, so a caller's `shadow-*` replaces the component's.

`Button` builds its own shadow from a `--drop` variable set per size (3px to 6px, `1vmin` for `xl`). Pressing it moves the button down by `--drop` minus 1px and shrinks the shadow to 1px. Hand-built tiles use `active:translate-y-[2px] active:shadow-none` for the same press.

On the TV, shadows are `shadow-[0_Nvmin_0_0_var(--color-ink)]` (34 uses). Three shadows blur. They are on the drifting photos (`PhotoDrift.tsx`), the phone frame in the tour, and the tour's drawn finger (`shadow-lg`, both in `views/Tour.tsx`).

## Layers

| Layer | Class | Used by |
| --- | --- | --- |
| Behind everything | `-z-10` | `Backdrop` |
| Local stacking | `z-10`, `z-20` | a head in front of a body (`Character.tsx`), a dragged card, sticky table columns, the tour's pointer |
| Floating on the page | `z-30` | `SectionNav`, `FloatingSave`, lobby chatter, `SongPlayer` |
| Phone tab bar | `z-40` | `PhoneShell.tsx` |
| Takeovers and dialogs | `z-50` | `Sheet`, `SuperCelebrationTakeover`, a full-screen video in `views/Overview.tsx` |
| Above dialogs | `z-[60]`, and `zIndex: 60` for confetti | `ReactionLayer`, `lib/confetti.ts` |

## Motion

### Animation utilities

`app.css` defines these:

| Utility | Keyframes | Timing | Used for |
| --- | --- | --- | --- |
| `animate-wobble` | `wobble` | 2.6s ease-in-out, infinite | A room title's letters; tilt from `--wobble-from` and `--wobble-to` |
| `animate-float` | `float` | 3.2s ease-in-out, infinite | The mascot |
| `animate-pulse-hot` | `pulse-hot` | 0.9s ease-in-out, infinite | A timer or status that needs attention |
| `animate-shimmer` | `shimmer` | 1.4s linear, infinite | Busy state, with the `shimmer` utility |
| `animate-spin-slow` | `spin` | 60s linear, infinite | `Sunburst` |
| `animate-dots` | `dots-drift` | 26s linear, infinite | The dot pattern of `Backdrop` (room themes only) |
| `animate-marquee` | `marquee` | 20s linear, infinite | Rows built from two identical halves (`PhotoDrift`, the podium's wins ticker) |
| `animate-leaf` | `leaf-fall` | `--leaf-time` (14s), `--leaf-delay` | `Backdrop` particles; a `@utility`, so each element's own variables apply |

Other custom utilities in `app.css`: `ink-outline`, `ink-outline-thin`, `backdrop-sky`, `backdrop-lines`, `backdrop-dots`, `sunburst`, `shimmer`, `safe-bottom`, and `no-scrollbar`.

### Motion springs

Components animate with the `motion` package. There are no named springs, and the code uses about 35 different stiffness and damping pairs. They fall into three groups.

- Entrances that bounce, with low damping. Cards arriving on the TV and the portal's room cards use them.
- Moves that settle, with stiffness 380 to 500 and damping 26 to 34. `Sheet` (380/34), the tab pill (500/32), and `FloatingSave` (400/26) use them.
- Presses, with stiffness 600 to 700. `Button` (700/18) and the PIN dots (600/14) use them.

Press feedback is `whileTap` scale: 0.95 for `Button`, 0.92 for PIN keys, and 0.97 or 0.88 for a few tiles. CSS transitions for presses use `duration-75`.

### Reduced motion

- `MotionConfig reducedMotion="user"` wraps the app (`apps/web/src/main.tsx`), so Motion drops transform and layout animations when the device asks for less motion.
- The `@media (prefers-reduced-motion: reduce)` rule at the end of `app.css` cuts every CSS animation and transition to 0.01ms and one iteration.
- `prefersReducedMotion()` in `lib/hooks.ts` is read by `views/Results.tsx` to reveal results at once.
- `lib/confetti.ts` passes `disableForReducedMotion: true`.
- PixiJS scenes do not read the setting.

## Breakpoints and variants

| Variant | Meaning | Uses |
| --- | --- | --- |
| `sm:` | 640px and wider. The main split between a phone and a bigger screen. | 97 |
| `lg:` | 1024px and wider. Extra grid columns on host pages. | 7 |
| `xl:` | 1280px and wider. | 1 |
| `portrait:` | Portrait orientation. A TV or tablet standing up. | 5 |
| `short:` | `max-height: 600px`, defined with `@custom-variant` in `app.css`. The login screen on the shortest phones. | 12 |
| `rtl:` | Right-to-left page. Mirrors arrow icons with `rtl:-scale-x-100`. | 6 |

`md:` and `2xl:` are not used.

## Surfaces

The app has four surfaces in one web app. The game's three share one `Root` in `apps/web/src/router.tsx`, which applies the look and draws the `Backdrop`. The admin portal is a separate lazy route with its own `Brand`.

| Surface | Entry | Viewport | Unit | Constraints in the code |
| --- | --- | --- | --- | --- |
| TV | `/tv`, `pages/Tv.tsx`, then `Stage tv` | 1920 by 1080 landscape, seen from across the room | `vmin` | No input after the splash; the cursor hides after 3 seconds idle. The only screen that plays sound, draws PixiJS scenes, and shows reactions and super celebrations. A view fills the screen and nobody can scroll it, so text that overflows scrolls itself at reading pace (`useAutoScroll` in `stage/useAutoScroll.ts`, used by the game's instructions in `views/Overview.tsx`). The splash exists because browsers block sound until a click. |
| Phone | `PhoneShell` at `/`, `/games`, `/leaderboard`, `/celebrate` | About 390 by 844 portrait, held in one hand | rem | A bottom tab bar with Home, Games, Scores, Host (hosts only), and Log out. The live show is the same `Stage` with `tv` false, so views render as cards in the page flow. Phones show `PhoneLineup` where the TV draws a scene. |
| Host remote | `PhoneShell` at `/host/*`, under `AdminLayout` | A phone, often while the host is talking | rem | A five-tab host navigation at the top. Host pages are one lazy chunk that guests never download (`router.tsx`). The remote narrows to `max-w-md` during a game. |
| Admin portal | `/admin/*`, `pages/portal/Portal.tsx`, inside `Brand` and `Shell` | Desktop and phone | rem | Always wears `PARTY_HQ` (`LOOK` in `brand.tsx`), never a room's theme. Its own lazy chunk and React Query client, outside the game's session. |

The `tv` prop on `ViewProps` (`stage/Stage.tsx`) switches a view between the two scales: `tv ? '…vmin classes…' : '…rem classes…'`. Ten stage files branch on it. The host's game editor previews the TV's details card in a container that uses `cqmin` units (`pages/host/GameEditor.tsx`), and the tour shows the phone app in a 390 by 844 frame scaled to fit the TV (`views/Tour.tsx`).

## Components

### UI kit (`apps/web/src/ui/`)

| Component | File | For | Props |
| --- | --- | --- | --- |
| `Button` | `Button.tsx` | Every pill button, with a press spring | `variant?: 'primary' \| 'go' \| 'gold' \| 'danger' \| 'plain' \| 'sky' \| 'grape'`, `size?: 'sm' \| 'md' \| 'lg' \| 'xl' \| 'icon'`, `block?`, plus `motion.button` props; `type` defaults to `"button"` |
| `LinkButton` | `Button.tsx` | A router link that looks like `Button` | the same look props plus `LinkProps` |
| `Panel` | `Panel.tsx` | The cream card | `div` props |
| `Chip` | `Panel.tsx` | A small paper pill for a fact or a status | `span` props |
| `SectionTitle` | `Panel.tsx` | An outlined cream title on the sky | `h2` props |
| `Field` | `fields.tsx` | A label, a control, and a hint | `{ label: string; hint?: ReactNode; children; className? }` |
| `ChoiceField` | `fields.tsx` | `Field`'s look for a group of buttons | the same as `Field` |
| `HelpField` | `fields.tsx` | A field whose explanation opens behind a help button | `{ label; help: ReactNode; children: (id) => ReactNode; className? }` |
| `TextInput` | `fields.tsx` | A text input | `input` props |
| `TextArea` | `fields.tsx` | A multi-line input | `textarea` props |
| `Select` | `fields.tsx` | A native select | `select` props |
| `ErrorNote` | `fields.tsx` | A cranberry alert from any error | `{ error: unknown; className? }`; renders nothing without an error |
| `Segmented` | `fields.tsx` | Two to four exclusive options | `{ value: T; onChange; options: { value: T; label: ReactNode }[] }` |
| `Sheet` | `Sheet.tsx` | A dialog that slides up on a phone and centres from `sm` | `{ open; onClose; title: string; children }` |
| `useConfirm` | `Confirm.tsx` | One confirmation sheet per screen | returns `[sheet, ask]`; `ask({ title, body, confirm, variant?: 'go' \| 'gold' \| 'danger' \| 'primary', onConfirm })` |
| `Loading` | `misc.tsx` | The floating room mascot and a label | `{ label?: string }` |
| `Empty` | `misc.tsx` | A dashed empty state with an emoji | `{ emoji: string; title: string; children? }` |
| `Avatar` | `Avatar.tsx` | A player's face in a team-coloured ring, with a crown for the host | `{ player; color?: string \| null; size?: string; className? }`; `size` is any CSS length |
| `AvatarStack` | `Avatar.tsx` | Overlapping faces with a "+N" | `{ players; color?; size?; max? }` |
| `TeamBadge` | `Avatar.tsx` | A team's emoji and name on its colour | `{ team: { name; color; emoji }; size?: 'sm' \| 'md' \| 'lg'; className? }` |
| `TimerPill` | `TimerPill.tsx` | A clock that keeps its width as digits change | `{ ms: number; hot?; tv?; className? }` |
| `FileDrop` | `FileDrop.tsx` | Pick or drop a file, checked against the upload kind | `{ kind: UploadKind; onFile; label; hint?; icon?; busy?; capture?; multiple?; className? }` |
| `FloatingSave` | `FloatingSave.tsx` | The save button of a long form, floating above the tab bar while dirty | `{ dirty; form: string; label; pending; disabled; error? }` |
| `SectionNav` | `SectionNav.tsx` | A sticky jump menu (a select on a phone, chips from `sm`) | `{ sections: { id; title }[] }`; sections carry `SECTION_SCROLL` |
| `SearchField` | `SearchField.tsx` | A search input with a clear button | `{ value; onChange; label; placeholder }` |
| `PinPad` | `PinPad.tsx` | A PIN entry with large keys over a real password input | `{ value; onChange; name?; autoComplete? }` |
| `EmojiField` | `EmojiField.tsx` | Pick one emoji from ideas or the full picker | `{ label; hint?; value; ideas: readonly string[]; onChange }` |
| `EmojiPickerPanel` | `EmojiPickerPanel.tsx` | The full picker, loaded lazily by `EmojiField` | `{ value; onPick }` |
| `SongPicker` | `SongPicker.tsx` | Upload a song or paste a YouTube link, or remove the current one | `{ song; busy; error; removeLabel; onFile; onLink; onRemove }` |
| `SongPreview` | `SongPicker.tsx` | A song as the host reads it | `{ song: Song }` |
| `LanguagePicker` | `LanguagePicker.tsx` | Pick an app language, optionally "follow the room" | `{ value; onChange; room?; labeled?; disabled?; className? }` |
| `QrCode` | `QrCode.tsx` | A QR code as SVG, dark on white | `{ text; label; className? }` |
| `Backdrop` | `Backdrop.tsx` | The sky, its pattern, and falling particles | `{ look: ThemeLook }` |
| `Sunburst` | `Backdrop.tsx` | Slowly turning rays behind a hero element | `{ className? }` |
| `BrandMark` | `BrandMark.tsx` | PartyHQ's mark and name, still and on one line | `{ className? }`; the font size comes from `className` |
| `WordmarkLook` | `WordmarkLook.tsx` | A room's event title in wobbling letters with the mascot | `{ look: ThemeLook; mascot?; className? }`; the font size comes from `className` |
| `Wordmark` | `Wordmark.tsx` | `BrandMark` while the look is `PARTY_HQ`, else `WordmarkLook` with the room's look | `{ mascot?; className? }` |
| `Mascot` | `Wordmark.tsx` | The current look's mascot image | `{ className? }` |
| `cn` | `cn.ts` | Joins class names; later classes win (`tailwind-merge`) | `(...parts: (string \| false \| null \| undefined)[]) => string` |
| `useApplyTheme` | `looks.ts` | Writes a look onto `<html>`, the browser bar, the tab icon, and the title | `(look: ThemeLook) => void` |
| `useThemeLook` | `theme.ts` | The look the screen wears now | `() => ThemeLook` |
| `useHomeScreen` | `homeScreen.ts` | Points the manifest and the home screen icon at the room, or at PartyHQ before sign-in | `() => void` |

`theme.ts`, `homeScreen.ts`, `Wordmark.tsx`, and `misc.tsx` read the game's API and session through `api/queries.ts`, so the admin portal does not use them. The portal uses `Backdrop`, `looks.ts`, `BrandMark`, `Button`, `Panel`, `fields.tsx`, `Confirm.tsx`, `LanguagePicker`, and `cn`.

### Stage building blocks (`apps/web/src/stage/`)

| Component | File | For |
| --- | --- | --- |
| `Stage` | `Stage.tsx` | Picks the view for the live phase; `tv` switches scale |
| `StandingsList`, `PlaceMark` | `Standings.tsx` | Ranked teams with points and tie notes, in both scales |
| `JoinCard` | `JoinCard.tsx` | Wi-Fi and join steps with QR codes, sized in em |
| `Character` | `Character.tsx` | An HTML figure with a `HeadCanvas` head and arms that act out a mood |
| `HeadCanvas` | `HeadCanvas.tsx` | A player's head strip drawn in a canvas |
| `PhoneLineup` | `PhoneLineup.tsx` | Who is playing, for phones, in place of a scene |
| `Scene` | `Scene.tsx` | The lazily loaded PixiJS canvas (`SceneCanvas.tsx`) |
| `PhotoDrift` | `PhotoDrift.tsx` | Party photos drifting behind the podium |
| `ReactionLayer` | `ReactionLayer.tsx` | Reactions popping up on the TV |
| `SuperCelebrationTakeover` | `SuperCelebrationTakeover.tsx` | A super celebration video over the whole TV |
| `ControlledVideo` | `ControlledVideo.tsx` | A game's video, driven by the host's remote |

### Admin portal (`apps/web/src/pages/portal/`)

| Component | File | For |
| --- | --- | --- |
| `Brand` | `brand.tsx` | Applies `LOOK` (always `PARTY_HQ`) and draws the `Backdrop` |
| `Title` | `brand.tsx` | `BrandMark`, for the sign-in and setup pages |
| `Loading` | `brand.tsx` | The portal's loading state, with the PartyHQ mark |
| `PortalLanguagePicker` | `brand.tsx` | The kit's `LanguagePicker`, unlabelled, kept on this device |
| `Shell` | `Shell.tsx` | The header with `BrandMark`, language, account, and sign-out, and the Rooms and AI keys tabs |
| `RoomCounts`, `OpenButtons`, `CopyButton` | `parts.tsx` | Room facts as chips, the TV and remote launch buttons, and copy to clipboard |

## Icons and illustration

- Icons come from `lucide-react`, imported in 42 files. No other icon set is installed, and lint refuses the common ones.
- Icons set `strokeWidth`. The values in use are 2.75 (67 icons), 3 (62), 3.5 (22), 2.5 (4), 2.6 (the navigation icons), 4 (3, check marks), and 2.25 (1). 21 icons use lucide's default of 2.
- Icon sizes follow the text beside them: `size-4` in small buttons, `size-5` in medium buttons and inputs, `size-6` or `size-7` in large buttons and tabs.
- Arrow icons that point along the reading direction carry `rtl:-scale-x-100`.
- Emoji do the work of illustrations. A team has an `emoji`, a game has an `emoji`, `Empty` takes one, and the remote shows the phase as an emoji (`PHASES` in `Remote.tsx`). A decorative emoji sits in a `span` with `aria-hidden`.
- A room's mascot is the PartyHQ mark (`party-hq.svg`) for Party, or a WebP in `apps/web/src/assets/`: `turkey.webp` for Thanksgiving and `santa.webp` for Christmas. A custom theme's mascot is the drawn logo. `WordmarkLook` floats it beside the title and `Loading` floats it above the label. Under the Party theme the mark floats like any mascot; in `BrandMark`, on PartyHQ's own screens, it never moves.
- `Backdrop` draws its particles as inline SVG with ink strokes: a leaf, a snowflake, or a sparkle, chosen by the look's `particles`.
- PixiJS scenes draw flat shapes with ink strokes (`stroke({ color: INK, … })`, 54 calls). Characters are `Bobblehead` rigs (`scenes/bobblehead.ts`) wearing the player's head sheet.
- The other inline SVGs are the QR code (`QrCode.tsx`) and the round-robin diagram (`pages/host/RoundRobinExplainer.tsx`).

## The PartyHQ brand

`BrandMark` (`apps/web/src/ui/BrandMark.tsx`) is the product's mark and name, for screens that belong to PartyHQ rather than to a party: the admin portal's header, its sign-in and setup pages (through `Title`), and the game's login page before anyone is in a room (through `Wordmark`). The mark is `apps/web/src/assets/party-hq.svg`, a TV showing the old no-signal colour bars. The name is `PARTY_HQ.title` (`'PartyHQ'`, one word), set in `font-display`, `text-white ink-outline`, one colour, on one line (`whitespace-nowrap`), left to right in every language, never animated, never translated.

`PARTY_HQ` in `looks.ts` is the look those screens wear:

| Part | Value |
| --- | --- |
| Sky | `#1c6fcf`, `#3a63d6`, `#5b56d7`, `#7b4bd6`, also the stylesheet's `--sky-*` defaults |
| Pattern | `'lines'`: still horizontal scan lines (`backdrop-lines`) |
| Particles | `null`: nothing falls |
| Accents | The kit's own: `primary` `#ff7a1a`, `highlight` `#ffc93c`, `panel` `#37b6e9` |
| Logo and favicon | `party-hq.svg` |
| Home screen | `PARTY_HQ_HOME_SCREEN` in `packages/shared/src/theme.ts`; icons in `apps/web/public/icons/party-hq-*.png` |

Thanksgiving, Christmas, and custom themes use `pattern: 'dots'`, which drift, and their falling bits. The Party theme (`PARTY` in `looks.ts`) is the brand dressed for a party: the same sky, scan lines, letters, mark, and home screen icons, plus falling sparkles and the room's title. `Wordmark` compares the look with `PARTY_HQ` by identity and shows `BrandMark` instead of a wobbling title, so `PARTY` is a separate object and a room wearing it gets `WordmarkLook`. After changing the mark, run `just render-icons`, which copies it to `apps/web/public/party-hq.svg` and renders the 180 and 512 pixel PNGs on the brand's sky.

## Theming

A look is a `ThemeLook` (`ui/looks.ts`): a `palette` (`ThemePalette`), the title's letter colours, a mascot URL, the falling particles, the sky pattern, a favicon, and the title.

| Look | Defined in | Who wears it | Sky | Primary | Pattern | Particles | Mascot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PartyHQ | `PARTY_HQ` in `looks.ts` | The admin portal, always; the game before sign-in | `#1c6fcf` to `#7b4bd6` | `#ff7a1a` | lines | none | `party-hq.svg` (as `BrandMark`) |
| Party | `PARTY` in `looks.ts` | A room, by default | `#1c6fcf` to `#7b4bd6` | `#ff7a1a` | lines | sparkles | `party-hq.svg` |
| Thanksgiving | `THANKSGIVING` in `looks.ts` | A room | `#e8674a` to `#ffe8b5` | `#ff7a1a` | dots | leaves | `turkey.webp` |
| Christmas | `XMAS` in `looks.ts` | A room | `#0c2442` to `#d6ecfa` | `#e23b3b` | dots | snow | `santa.webp` |
| Custom | the room's `kv`, through `useThemeLook` in `theme.ts` | A room | from the logo, or the host's | from the logo, or the host's | dots | sparkles | the drawn logo |

`useThemeLook` returns `PARTY_HQ` until someone is signed in to a room, then the room's theme. A room that never picked one wears Party, and a custom theme falls back to Party until its logo and palette exist; its title letters are `[highlight, '#fff5e1', primary, pop, fresh]`. The portal never calls `useThemeLook`: `Brand` applies `PARTY_HQ` directly.

`useApplyTheme` writes the palette onto `<html>` as inline CSS variables, which beat the stylesheet's defaults:

| Variable | Palette key |
| --- | --- |
| `--color-pumpkin` | `primary` |
| `--color-pumpkin-deep` | `primaryDeep` |
| `--color-gold` | `highlight` |
| `--color-sky` | `panel` |
| `--color-sky-deep` | `panelDeep` |
| `--sky-0` to `--sky-3` | `sky[0]` to `sky[3]` |

`TOKENS` in `looks.ts` is that list. `--color-cranberry` and `--color-leaf` are left out on purpose, because they mean danger and go, and a theme must never turn a delete button green. `ink`, `ink-soft`, `cream`, `paper`, `oat`, and `grape` are not themed either. The palette's `pop` and `fresh` colours reach only the title letters, and `confetti` only the falling particles. The token names are Thanksgiving's, so under Christmas `bg-sky` is evergreen (`#1f9a73`) and `bg-pumpkin` is red.

`paletteFromLogo` (`apps/server/src/theme/palette.ts`) reads the logo's three strongest hues and rebuilds each colour at a fixed saturation and lightness: `primary` at 85% and 55%, `highlight` at 92% and 62%, `panel` at 68% and 55%, and the sky from 38% to 85% lightness. Fixed lightness keeps contrast close across hues but not equal. Measured against ink, a custom `primary` falls below 4.5:1 for hues from about 213° to 294° and from 318° to 9°, with a low of 2.1:1 at 240°.

A host can change a drawn theme's colours in Settings (**Edit colours**): the sky's top and bottom, `primary`, `highlight`, `panel`, and `pop`. They are stored apart from the logo's colours as overrides, and `withColorOverrides` (`packages/shared/src/theme.ts`) lays them on: the sky's two middle stops are blended between its ends in HSL, the short way round the wheel (`blendColors`), `primaryDeep` and `panelDeep` follow their accent at the step `paletteFromHues` uses (`deepShade`: the same hue, 13 points darker), `fresh` stays the logo's, and `confetti` is rebuilt from the theme's colours in `paletteFromHues`' order. A host's colour skips the fixed lightness, so the editor shows a warning when ink on `primary`, `highlight`, or `panel` measures under 3:1 (`contrast` in `lib/color.ts`), and saves it anyway.

## Accessibility as it stands

### Contrast

Measured with the WCAG 2 formula on the default values:

| Pair | Ratio |
| --- | --- |
| `ink` on `paper` | 16.4:1 |
| `ink` on `cream` | 15.5:1 |
| `ink-soft` on `paper` | 7.2:1 |
| `ink-soft` on `cream` | 6.7:1 |
| `ink-soft` on `oat` | 5.7:1 |
| `ink` on `pumpkin` | 6.4:1 |
| `ink` on `gold` | 10.9:1 |
| `ink` on `leaf` | 7.3:1 |
| `ink` on `sky` | 7.2:1 |
| white on `cranberry` | 4.9:1 |
| white on `grape` | 5.5:1 |
| `cranberry` text on `cream` | 4.6:1 |
| `pumpkin-deep` text on `cream` | 3.4:1 (used only for display-font titles) |
| `leaf` text on `paper` | 2.3:1 |
| `leaf` text on `cream` | 2.1:1 |
| `ink` on Christmas `primary` (`#e23b3b`) | 3.9:1 |
| `ink` on Christmas `panel` (`#1f9a73`) | 4.7:1 |
| The focus ring (ink between white bands) on any sky, panel, or button colour | 4.3:1 or better |

Cream, gold, and white text on the sky rely on `ink-outline` for contrast, not on the sky's colour. Placeholder text (`ink-soft/60` on paper) is about 2.8:1.

### Focus

`:focus-visible` in `app.css` draws a 3px `ink` outline with a 2px offset, inside a 7px white ring (`--tw-ring-shadow`), on every element. The white shows in the gap and outside the outline, so the ring reads on every sky, panel, and button colour; no single colour does (grape is the PartyHQ sky's own colour, ink vanishes on the Christmas night, white on cream). The ring is a ring shadow, which Tailwind's `shadow-*` utilities add to their own, so a focused sticker keeps its hard shadow. `FileDrop` and `PinPad` move the same ring onto their visible box with `has-[:focus-visible]:` and `peer-focus-visible:` (`outline-ink ring-7 ring-white`). The emoji search in `EmojiPickerPanel.tsx` replaces it with `ring-4 ring-gold`.

### Names, roles, and live regions

- `apps/web/scripts/check-labels.ts` fails `pnpm --filter @playgiving/web test` on words written straight into JSX and on user-facing attributes (`aria-label`, `title`, `placeholder`, `alt`, `label`, `hint`). `check-catalogs.ts` runs beside it. Both pass today.
- Icon-only buttons take `aria-label` from the catalog. `Sheet` is `role="dialog"` with `aria-modal` and closes on Escape. `ErrorNote` is `role="alert"`. `TimerPill` is `role="timer"`. `Segmented` is a `radiogroup`. Toggle tiles use `aria-pressed`, `role="radio"`, or `role="checkbox"`.
- Every `img` has an `alt`, empty when the image is decorative.

### Touch targets

Kit controls are at least 48px tall (`min-h-12`). Smaller targets exist: the `HelpField` button (`size-8`), the photo delete button in `PartyPhotos.tsx` (`size-8`), the clear button in `SearchField` (`size-9`), `SectionNav` chips (`min-h-10`), the view toggle in `pages/Games.tsx` (`min-h-10`), and the portal's tabs (`min-h-11`, `Shell.tsx`).

### Right to left

- The i18n store sets `dir` and `lang` on `<html>` (`apps/web/src/i18n/store.ts`).
- Layout uses logical classes (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, about 110 uses). No `ml-`, `mr-`, `pl-`, or `pr-` class is used. Physical sides appear only where the side is physical: a figure's arms (`Character.tsx`), coordinates measured from the screen (`views/Tour.tsx`, `ReactionLayer.tsx`), a speech bubble's tail (`LobbyChatter.tsx`), and centring with `left-1/2 -translate-x-1/2`.
- `WordmarkLook` takes the title's direction from its own first letter and wobbles joined scripts (Arabic, Devanagari) a word at a time. `BrandMark` is always left to right.
- The game editor sets `lang` and `dir` on fields that hold another language's translation (`GameTranslations.tsx`).
- `TranslationProgress.tsx` forces `dir="ltr"` on a numeric fraction.
