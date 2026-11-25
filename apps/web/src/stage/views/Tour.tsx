import { REACTIONS, RoomName, type Player, type ReactionKind } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { phoneTourControl, TOUR_PARAM } from '../../api/phoneTour.ts';
import { useHealth, type Show } from '../../api/queries.ts';
import { lastRoom } from '../../api/session.ts';
import { Sunburst } from '../../ui/Backdrop.tsx';
import { cn } from '../../ui/cn.ts';
import { Panel } from '../../ui/Panel.tsx';
import { HeadCanvas } from '../HeadCanvas.tsx';
import { prefetchHeads } from '../heads.ts';
import { JoinCard, joinAddress } from '../JoinCard.tsx';
import { SongPlayer } from '../SongPlayer.tsx';
import type { StateOf, ViewProps } from '../Stage.tsx';

/** The phone the tour shows: the app at a common phone's size, scaled to fit the TV. */
const PHONE = { width: 390, height: 844, bezel: 16 };
/** Each step stays up at least this long, so a fast one is still readable. */
const MIN_STEP_MS = 7000;

type Finger = { x: number; y: number; shown: boolean; taps: number };
const HIDDEN: Finger = { x: PHONE.width / 2, y: PHONE.height * 0.7, shown: false, taps: 0 };

/**
 * A name list opened from the login's name picker, drawn over the phone: a page can't open a
 * native dropdown itself. `lit` is the row under the finger, or -1.
 */
type Picker = { top: number; left: number; width: number; names: string[]; lit: number };
const PICKER = { rows: 6, row: 42, pad: 6 };
type Draw = { setFinger: Dispatch<SetStateAction<Finger>>; setPicker: (picker: Picker | null) => void };

const STOPPED = new Error('tour stopped');
/** The phone app's tab bar, over the bottom of every page: nothing under it can be tapped. */
const TAB_BAR = 110;

/**
 * Drives the real app in the tour's frame the way a thumb would. It moves to the page a tap would
 * open, scrolls, types into fields, and shows the finger where the tap lands. It really presses
 * only controls that change nothing but what that page shows (PIN keys, who's in a celebration,
 * links to another page);
 * a button that sends something (logging in, making a video) only gets a drawn tap, since anything
 * sent would go as the TV's host.
 */
class PhoneDriver {
  constructor(
    private readonly frame: HTMLIFrameElement,
    private readonly draw: Draw,
    private readonly signal: { stopped: boolean },
  ) {}

  private setFinger(update: SetStateAction<Finger>): void {
    this.draw.setFinger(update);
  }

  /** The frame's own window: its constructors (Event, HTMLInputElement) are the ones its page's elements use. */
  private get win() {
    return this.frame.contentWindow! as Window & typeof globalThis;
  }

  async wait(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
    if (this.signal.stopped) throw STOPPED;
  }

  /** Opens a page in the app's own router, as a tap on a link would, at its top once it has drawn. */
  async go(path: string): Promise<void> {
    this.win.history.pushState(null, '', path);
    this.win.dispatchEvent(new PopStateEvent('popstate'));
    await this.wait(350);
    this.win.scrollTo({ top: 0 });
    await this.wait(350);
  }

  signIn(signedIn: boolean): void {
    phoneTourControl(this.win)?.setSignedIn(signedIn);
  }

  /** The first element matching the selector right now, or null. */
  query<E extends HTMLElement = HTMLElement>(selector: string): E | null {
    return this.win.document.querySelector<E>(selector);
  }

  queryAll<E extends HTMLElement = HTMLElement>(selector: string): E[] {
    return [...this.win.document.querySelectorAll<E>(selector)];
  }

  /** The first element matching the selector (and text), once the page has drawn it. */
  async find<E extends HTMLElement = HTMLElement>(selector: string, text?: RegExp, timeoutMs = 4000): Promise<E> {
    for (let waited = 0; waited <= timeoutMs; waited += 150) {
      const found = [...this.win.document.querySelectorAll<E>(selector)].find((el) => !text || text.test(el.textContent ?? ''));
      if (found) return found;
      await this.wait(150);
    }
    throw new Error(`The tour found no ${selector} ${text ?? ''}`);
  }

  async scrollBy(top: number): Promise<void> {
    this.win.scrollBy({ top, behavior: 'smooth' });
    await this.wait(900);
  }

  async scrollTo(el: HTMLElement, block: ScrollLogicalPosition = 'center'): Promise<void> {
    el.scrollIntoView({ behavior: 'smooth', block });
    await this.wait(900);
  }

  /** Scrolls the element into the part of the screen a thumb can see: below the top edge, above the tab bar. */
  async reveal(el: HTMLElement): Promise<void> {
    const box = el.getBoundingClientRect();
    if (box.top >= 40 && box.bottom <= this.win.innerHeight - TAB_BAR) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await this.wait(800);
  }

  async pointAt(el: HTMLElement): Promise<void> {
    await this.reveal(el);
    const box = el.getBoundingClientRect();
    this.setFinger((f) => ({ ...f, x: box.left + box.width / 2, y: box.top + box.height / 2, shown: true }));
    await this.wait(750);
  }

  /** Shows a tap on the element: the finger presses and the element dips, as under a real thumb. */
  async tap(el: HTMLElement): Promise<void> {
    await this.pointAt(el);
    this.setFinger((f) => ({ ...f, taps: f.taps + 1 }));
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }, { transform: 'scale(1)' }], { duration: 320 });
    await this.wait(450);
  }

  /** Taps and really presses a control that changes nothing but this page (see the class). */
  async press(el: HTMLElement): Promise<void> {
    await this.tap(el);
    el.click();
  }

  /** Opens the name picker, slides down its list to `value`, and picks it, as on a phone. */
  async pickFrom(select: HTMLSelectElement, value: string): Promise<void> {
    await this.tap(select);
    const options = [...select.options].filter((option) => option.value);
    const at = Math.max(
      0,
      options.findIndex((option) => option.value === value),
    );
    const start = Math.max(0, Math.min(at - 2, options.length - PICKER.rows));
    const box = select.getBoundingClientRect();
    const picker: Picker = { top: box.bottom + 6, left: box.left, width: box.width, names: options.slice(start, start + PICKER.rows).map((o) => o.text), lit: -1 };
    this.draw.setPicker(picker);
    await this.wait(1000);
    const row = at - start;
    this.setFinger((f) => ({ ...f, x: box.left + box.width * 0.35, y: picker.top + PICKER.pad + PICKER.row * (row + 0.5), shown: true }));
    await this.wait(750);
    this.draw.setPicker({ ...picker, lit: row });
    this.setFinger((f) => ({ ...f, taps: f.taps + 1 }));
    await this.wait(500);
    this.draw.setPicker(null);
    const setValue = Object.getOwnPropertyDescriptor(this.win.HTMLSelectElement.prototype, 'value')!.set!;
    setValue.call(select, options[at]!.value);
    select.dispatchEvent(new this.win.Event('change', { bubbles: true }));
    await this.wait(600);
  }

  /** Empties a field, so the next loop starts from the page as a guest finds it. */
  clear(el: HTMLInputElement | HTMLTextAreaElement): void {
    const proto = el.tagName === 'TEXTAREA' ? this.win.HTMLTextAreaElement.prototype : this.win.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, '');
    el.dispatchEvent(new this.win.Event('input', { bubbles: true }));
  }

  /** Types into an input the way a keyboard does, so the page's own state follows along. */
  async type(el: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
    const proto = el.tagName === 'TEXTAREA' ? this.win.HTMLTextAreaElement.prototype : this.win.HTMLInputElement.prototype;
    const setValue = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
    for (let i = 1; i <= text.length; i++) {
      setValue.call(el, text.slice(0, i));
      el.dispatchEvent(new this.win.Event('input', { bubbles: true }));
      await this.wait(65);
    }
  }

  hideFinger(): void {
    this.setFinger((f) => ({ ...f, shown: false }));
  }
}

/**
 * Example super celebrations, made ahead of time by the app's own pipeline from players at the host's
 * party (Ale, Dario, and Jonathan), one with one character and one with two. The tour types each
 * `prompt` before its video plays: the prompt is what made that video.
 */
const EXAMPLES = {
  solo: { src: '/tour/celebration-solo.mp4', label: 'One character', prompt: 'Alejandra dancing on a pumpkin pie', cast: ['Ale'] },
  duo: { src: '/tour/celebration-duo.mp4', label: 'Two characters', prompt: 'Dario taunting Jonathan for winning the bottle flip', cast: ['Dario', 'Jonathan'] },
} as const;
type Example = keyof typeof EXAMPLES;
/** How long each example stays up: the clips are 6 seconds. */
const EXAMPLE_MS = 6300;

type Ctx = { phone: PhoneDriver; guest: Player; pop: (kind: ReactionKind, text?: string) => void; showExample: (example: Example | null) => void };

/** The faces the tour taps, in order: each pops the guest's character up on the TV, the second shouting words typed first. */
const TOUR_REACTIONS = ['laugh', 'cheer'] as const satisfies readonly ReactionKind[];
type Step = { key: string; emoji: string; title: string; caption: string; run: (ctx: Ctx) => Promise<void> };

/**
 * Picks exactly the people a celebration stars, by name, the way a guest would: first unpicking
 * anyone else (two at most can be picked), then picking each one. The guest's own chip says "You".
 * A room without those players keeps whoever is picked, plus one friend when two should star.
 */
async function pickCast(phone: PhoneDriver, guest: Player, names: readonly string[]): Promise<void> {
  const chips = () => phone.queryAll<HTMLButtonElement>('button[aria-pressed]');
  const nameOf = (chip: HTMLElement) => {
    const label = chip.querySelector('.truncate')?.textContent?.trim() ?? '';
    return label === 'You' ? guest.name : label;
  };
  const wanted = (chip: HTMLElement) => names.includes(nameOf(chip));
  const present = chips().filter(wanted);
  if (present.length === names.length) {
    for (const chip of chips().filter((c) => c.getAttribute('aria-pressed') === 'true' && !wanted(c))) await phone.press(chip);
    for (const name of names) {
      const chip = chips().find((c) => nameOf(c) === name && c.getAttribute('aria-pressed') !== 'true');
      if (chip) await phone.press(chip);
    }
  } else if (names.length === 2) {
    const free = chips().filter((c) => c.getAttribute('aria-pressed') !== 'true' && !c.disabled);
    const friend = free.find((c) => c.querySelector('img')) ?? free[0];
    if (friend) await phone.press(friend);
  }
  await phone.wait(900);
}

/** The PIN the tour presses: only the dots fill in, and nothing is ever sent. */
const TOUR_PIN = '1234';

/** What the tour shows, in order. Each step runs on the real pages; the captions are written for this room. */
function tourSteps(show: Show, videos: boolean): Step[] {
  const room = RoomName.safeParse(lastRoom()).success ? lastRoom() : null;
  const address = joinAddress();
  const { pickNameAtLogin, superCelebrations } = show.settings;
  const steps: Step[] = [
    {
      key: 'join',
      emoji: '👋',
      title: 'Join the party',
      caption: `${address ? `Open ${address} on your phone` : 'Open the game on your phone'}, type the room name${room ? ` (${room})` : ''}, then ${pickNameAtLogin ? 'pick your name' : 'your username'} and your PIN.`,
      run: async ({ phone, guest }) => {
        phone.signIn(false);
        // The room field on a phone that has never joined; otherwise the name, once the room's list has loaded.
        const field = await phone.find('[name=username], [name=room]');
        await phone.wait(900);
        if (field.tagName === 'SELECT') await phone.pickFrom(field as HTMLSelectElement, guest.username);
        else if (field.getAttribute('name') === 'username') {
          await phone.tap(field);
          await phone.type(field as HTMLInputElement, guest.username);
        } else {
          // A phone that has never joined asks for the room first; the caption covers the rest.
          await phone.pointAt(field);
          await phone.wait(2500);
        }
        // The PIN keys only fill in the dots; "Let's play!" only gets a drawn tap, so nobody logs in.
        if (phone.query('form [name=username]')) {
          for (const digit of TOUR_PIN) await phone.press(await phone.find('button', new RegExp(`^${digit}$`)));
          const letsPlay = await phone.find('button[type=submit]');
          await phone.scrollTo(letsPlay);
          await phone.tap(letsPlay);
          await phone.wait(900);
        }
        phone.hideFinger();
        phone.signIn(true);
        await phone.wait(600);
      },
    },
    {
      key: 'react',
      emoji: '😂',
      title: 'React on the TV',
      caption: 'Tap a face on Home and your character pops up right here on the TV. Type a few words first, and your character shouts them.',
      run: async ({ phone, guest, pop }) => {
        await phone.go('/');
        await phone.scrollTo(await phone.find('h2', /React on the TV/), 'start');
        const face = (kind: ReactionKind) => phone.find('button', new RegExp(`${REACTIONS[kind].label}$`));
        const [plain, shouted] = TOUR_REACTIONS;
        await phone.tap(await face(plain));
        pop(plain);
        await phone.wait(2600);
        const shout = await phone.find<HTMLInputElement>('input[aria-label="Something to shout"]');
        const team = guest.teamId ? show.teamById.get(guest.teamId) : undefined;
        const words = team ? `Go ${team.name}!` : 'Best party ever!';
        await phone.tap(shout);
        phone.hideFinger();
        await phone.type(shout, words);
        await phone.wait(500);
        await phone.tap(await face(shouted));
        pop(shouted, words);
        await phone.wait(2800);
        phone.clear(shout);
        phone.hideFinger();
      },
    },
    {
      key: 'games',
      emoji: '🎮',
      title: 'See the games',
      caption: 'The Games tab has every game: who plays, how to play, and the video that explains it.',
      run: async ({ phone }) => {
        await phone.go('/games');
        const card = await phone.find('a[href^="/games/"]');
        await phone.tap(card);
        phone.hideFinger();
        await phone.go(card.getAttribute('href')!);
        await phone.wait(1500);
        await phone.scrollBy(320);
        await phone.wait(1600);
      },
    },
    {
      key: 'scores',
      emoji: '🏆',
      title: 'Follow the scores',
      caption: 'Scores shows every team’s points and who’s winning, updated after every game.',
      run: async ({ phone }) => {
        await phone.go('/leaderboard');
        await phone.wait(4500);
      },
    },
  ];
  if (superCelebrations && videos) {
    steps.push({
      key: 'celebrate',
      emoji: '🎬',
      title: 'Make a super celebration',
      caption: 'Describe a scene, pick one or two characters, and AI makes a short video starring them. When it’s ready, send it to the TV.',
      run: async ({ phone, guest, showExample }) => {
        // Super celebrations open from their card on Home; the card is only a link, so the tap is real.
        await phone.go('/');
        const card = await phone.find('a[href="/celebrate"]');
        await phone.scrollTo(card);
        await phone.press(card);
        phone.hideFinger();
        await phone.wait(900);
        const box = await phone.find<HTMLTextAreaElement>('textarea');
        try {
          for (const example of ['solo', 'duo'] as const) {
            // Each example's own prompt goes in the box, so what's typed is what made the video.
            await phone.scrollTo(box);
            await phone.tap(box);
            phone.hideFinger();
            phone.clear(box);
            await phone.type(box, EXAMPLES[example].prompt);
            await phone.wait(400);
            await phone.scrollTo(await phone.find('p', /Who's in it\?/), 'start');
            await pickCast(phone, guest, EXAMPLES[example].cast);
            // The button is below the fold: scroll down to it. It only gets a drawn tap, so no video is made.
            const make = await phone.find('button', /Make my celebration/);
            await phone.scrollTo(make);
            await phone.tap(make);
            await phone.wait(500);
            phone.hideFinger();
            showExample(example);
            await phone.wait(EXAMPLE_MS);
            showExample(null);
            await phone.wait(400);
          }
        } finally {
          showExample(null);
        }
      },
    });
  }
  return steps;
}

/** A guest to show the app as: one with a drawn character and faces if there is one, so the tour looks like the party. */
function pickGuest(players: Player[]): Player | null {
  const guests = players.filter((p) => p.role !== 'admin');
  const drawn = guests.filter((p) => p.avatarUrl && Object.keys(p.reactionFaces).length > 0);
  const pool = drawn.length > 0 ? drawn : guests.length > 0 ? guests : players;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

/** The phone's scale on this screen: the whole phone fits in most of the TV's height. */
function usePhoneScale(): number {
  const measure = () => (window.innerHeight * 0.86) / (PHONE.height + PHONE.bezel * 2);
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const update = () => setScale(measure());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return scale;
}

/** The login's name list, open under its picker the way a phone shows it, in the phone's own pixels. */
function NamePicker({ picker }: { picker: Picker }) {
  return (
    <motion.ul
      className="absolute z-10 overflow-hidden rounded-2xl border-[3px] border-ink bg-paper shadow-hard"
      style={{ top: picker.top, left: picker.left, width: picker.width, padding: PICKER.pad }}
      initial={{ opacity: 0, y: -8, scaleY: 0.85 }}
      animate={{ opacity: 1, y: 0, scaleY: 1 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
    >
      {picker.names.map((name, i) => (
        <li key={i} className={cn('flex items-center rounded-xl px-3 font-semibold', i === picker.lit && 'bg-gold')} style={{ height: PICKER.row }}>
          {name}
        </li>
      ))}
    </motion.ul>
  );
}

/** An example celebration, big over the steps, the way it would play on the TV. */
function ExampleVideo({ example }: { example: Example }) {
  const { src, label, prompt } = EXAMPLES[example];
  return (
    <motion.div
      className="absolute top-[-5.5vmin] left-0 z-20 w-[106%] overflow-hidden rounded-[3vmin] border-[0.7vmin] border-ink bg-ink shadow-[0_1.4vmin_0_0_var(--color-ink)]"
      initial={{ opacity: 0, scale: 0.85, rotate: -2 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 240, damping: 20 }}
    >
      <video src={src} className="block aspect-video w-full" autoPlay muted playsInline preload="auto" aria-label={`An example super celebration: ${prompt}`} />
      <span className="absolute top-[1.6vmin] left-[1.6vmin] flex max-w-[90%] flex-col gap-[0.5vmin] rounded-[2vmin] border-[0.45vmin] border-ink bg-gold px-[2vmin] py-[1vmin] leading-none shadow-[0_0.6vmin_0_0_var(--color-ink)]">
        <span className="font-sans text-[2vmin] font-bold tracking-wide text-ink-soft uppercase">🎬 {label}</span>
        <span className="font-display text-[3vmin] leading-tight">“{prompt}”</span>
      </span>
    </motion.div>
  );
}

/** The guest's character popping up beside the phone, the way a reaction pops up on the TV. */
function ReactionPop({ guest, color, kind, text }: { guest: Player; color: string; kind: ReactionKind; text?: string }) {
  return (
    <motion.div
      className="pointer-events-none absolute bottom-[4%] left-[78%] z-20 flex items-end gap-[1.5vmin]"
      initial={{ y: '60vh', rotate: -8 }}
      animate={{ y: 0, rotate: 0 }}
      exit={{ y: '60vh', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 15 }}
    >
      <HeadCanvas url={guest.reactionFaces[kind] ?? guest.avatarUrl ?? guest.photoUrl} name={guest.name} color={color} className="block size-[24vmin]" />
      <span className="mb-[8vmin] rounded-[3vmin] whitespace-nowrap border-[0.5vmin] border-ink bg-paper px-[2.4vmin] py-[1.2vmin] font-display text-[4.4vmin] leading-none shadow-[0_0.8vmin_0_0_var(--color-ink)]">
        {text ?? REACTIONS[kind].line}
      </span>
    </motion.div>
  );
}

function TvTour({ show }: { show: Show }) {
  const [guest] = useState(() => pickGuest(show.players));
  const videos = useHealth().data?.aiVideos === true;
  const scale = usePhoneScale();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const [finger, setFinger] = useState<Finger>(HIDDEN);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [pop, setPop] = useState<{ kind: ReactionKind; text?: string; id: number } | null>(null);
  const [example, setExample] = useState<Example | null>(null);
  const steps = tourSteps(show, videos);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const color = (guest?.teamId && show.teamById.get(guest.teamId)?.color) || '#ff8a3d';

  // The faces the tour pops up, loaded ahead so the first tap shows the character at once.
  useEffect(() => {
    if (guest) prefetchHeads(TOUR_REACTIONS.map((kind) => guest.reactionFaces[kind] ?? guest.avatarUrl ?? guest.photoUrl));
  }, [guest]);

  // The example videos too, so each one starts the moment it shows.
  useEffect(() => {
    if (show.settings.superCelebrations && videos) for (const { src } of Object.values(EXAMPLES)) void fetch(src).catch(() => {});
  }, [show.settings.superCelebrations, videos]);

  // The phone app inside is ready once it has drawn its tab bar and taken the tour's controls.
  useEffect(() => {
    const check = setInterval(() => {
      const win = frameRef.current?.contentWindow;
      if (phoneTourControl(win) && win?.document.querySelector('nav[aria-label="Main"]')) {
        setReady(true);
        clearInterval(check);
      }
    }, 300);
    return () => clearInterval(check);
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    if (!ready || !frame || !guest) return;
    const signal = { stopped: false };
    const phone = new PhoneDriver(frame, { setFinger, setPicker }, signal);
    let pops = 0;
    const ctx: Ctx = {
      phone,
      guest,
      pop: (kind, text) => {
        const id = ++pops;
        setPop({ kind, text, id });
        setTimeout(() => setPop((current) => (current?.id === id ? null : current)), 2400);
      },
      showExample: setExample,
    };
    void (async () => {
      for (;;) {
        for (const [i, step] of stepsRef.current.entries()) {
          setActive(i);
          const started = Date.now();
          try {
            await step.run(ctx);
          } catch (error) {
            if (error === STOPPED) return;
            // A page that drew differently than expected skips its step; the tour goes on.
            console.warn(error);
          }
          try {
            await phone.wait(Math.max(0, MIN_STEP_MS - (Date.now() - started)));
          } catch {
            return;
          }
          phone.hideFinger();
        }
      }
    })();
    return () => {
      signal.stopped = true;
      setPicker(null);
      phoneTourControl(frame.contentWindow)?.setSignedIn(true);
    };
  }, [ready, guest]);

  const step = steps[Math.min(active, steps.length - 1)]!;
  const { settings } = show;
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-[5vw] px-[5vw]">
      {/* The tour plays the host's tour song, and nothing without one. */}
      {settings.tourMusic && <SongPlayer song={settings.tourMusic} state="playing" />}
      <Sunburst className="opacity-60" />

      <div className="relative shrink-0" style={{ width: (PHONE.width + PHONE.bezel * 2) * scale, height: (PHONE.height + PHONE.bezel * 2) * scale }}>
        <div
          className="absolute top-0 left-0 origin-top-left rounded-[60px] bg-ink shadow-[0_24px_60px_rgb(0_0_0/0.35)]"
          style={{ width: PHONE.width + PHONE.bezel * 2, height: PHONE.height + PHONE.bezel * 2, padding: PHONE.bezel, transform: `scale(${scale})` }}
        >
          <div className="relative size-full overflow-hidden rounded-[46px] bg-cream">
            {guest && (
              <iframe
                ref={frameRef}
                title="The app on a guest's phone"
                src={`/?${TOUR_PARAM}=${encodeURIComponent(guest.id)}`}
                className="pointer-events-none block border-0"
                style={{ width: PHONE.width, height: PHONE.height }}
                tabIndex={-1}
                aria-hidden
              />
            )}
            {!ready && <div className="absolute inset-0 animate-shimmer shimmer" />}
            <AnimatePresence>{picker && <NamePicker picker={picker} />}</AnimatePresence>
            <motion.div
              className="pointer-events-none absolute top-0 left-0 z-10 size-14 rounded-full border-[3px] border-ink bg-white/60 shadow-lg"
              animate={{ x: finger.x - 28, y: finger.y - 28, opacity: finger.shown ? 1 : 0 }}
              transition={{ type: 'spring', stiffness: 160, damping: 20 }}
            >
              <motion.span
                key={finger.taps}
                className="absolute inset-0 rounded-full border-[3px] border-pumpkin"
                initial={{ scale: 1, opacity: finger.taps ? 1 : 0 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{ duration: 0.5 }}
              />
            </motion.div>
          </div>
        </div>
        <AnimatePresence>{pop && guest && <ReactionPop key={pop.id} guest={guest} color={color} kind={pop.kind} text={pop.text} />}</AnimatePresence>
      </div>

      <div className="relative flex max-w-[92vmin] min-w-0 flex-1 flex-col gap-[3vmin]">
        <AnimatePresence>{example && <ExampleVideo key={example} example={example} />}</AnimatePresence>
        <h1 className="font-display text-[7vmin] leading-none text-cream ink-outline">Play along on your phone</h1>
        <ol className="flex flex-col gap-[1.2vmin]">
          {steps.map((s, i) => (
            <motion.li
              key={s.key}
              animate={{ scale: i === active ? 1.04 : 1, opacity: i === active ? 1 : 0.7 }}
              className={cn(
                'flex origin-left items-center gap-[1.6vmin] rounded-full border-[0.45vmin] border-ink px-[2vmin] py-[1vmin] font-display text-[3.6vmin] leading-none',
                i === active ? 'bg-gold shadow-[0_0.7vmin_0_0_var(--color-ink)]' : 'bg-paper',
              )}
            >
              <span aria-hidden>{s.emoji}</span>
              {s.title}
            </motion.li>
          ))}
        </ol>
        <AnimatePresence mode="wait">
          <motion.p
            key={step.key}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="rounded-[3vmin] border-[0.5vmin] border-ink bg-paper px-[3vmin] py-[2vmin] text-[3.4vmin] leading-snug font-semibold shadow-[0_0.9vmin_0_0_var(--color-ink)]"
          >
            {step.caption}
          </motion.p>
        </AnimatePresence>
        <JoinCard address={joinAddress()} wifiName={settings.wifiName} wifiPassword={settings.wifiPassword} className="self-start text-[2.6vmin]" />
      </div>
    </div>
  );
}

/** The TV walks guests through the app on a phone; phones just point at the TV. */
export function TourView({ show, tv }: ViewProps<StateOf<'tour'>>) {
  if (tv) return <TvTour show={show} />;
  return (
    <Panel className="flex flex-col items-center gap-2 text-center">
      <span className="text-5xl" aria-hidden>
        📱
      </span>
      <p className="font-display text-2xl">Look at the TV</p>
      <p className="font-semibold text-ink-soft">It's showing how to use this app, one tap at a time.</p>
    </Panel>
  );
}
