import { SUPER_CELEBRATION_PROMPT_MAX, type Player, type PlayerId, type SuperCelebration, type SuperCelebrationState } from '@playgiving/shared';
import { ChevronLeft, Clapperboard, Hourglass, Pencil, Play, RotateCcw, Trash2, Tv, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useServerNow } from '../api/live.ts';
import { useApi, useShow, useSuperCelebrations, type Show } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { cn } from '../ui/cn.ts';
import { useConfirm } from '../ui/Confirm.tsx';
import { ErrorNote, Field, TextArea } from '../ui/fields.tsx';
import { Empty, Loading } from '../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../ui/Panel.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { castNames } from '../stage/SuperCelebrationTakeover.tsx';

const IDEAS = ['Surfing a giant wave of gravy while the crowd goes wild', 'Lifting the winners’ trophy on a parade float of pies'];

/** A suggestion, and who it stars when it names people. */
type Idea = { text: string; cast?: PlayerId[] };

/**
 * You taunting someone on another team, picked at random (someone with a character when anyone has one), and
 * starring the two of you. None with fewer than two teams, or nobody to taunt.
 */
function tauntIdea(self: Player, show: Show): Idea | null {
  if (show.teams.length < 2) return null;
  const rivals = show.players.filter((p) => p.id !== self.id && p.teamId && p.teamId !== self.teamId);
  const withCharacter = rivals.filter((p) => p.avatarUrl);
  const pool = withCharacter.length > 0 ? withCharacter : rivals;
  const rival = pool[Math.floor(Math.random() * pool.length)];
  const team = rival?.teamId ? show.teamById.get(rival.teamId) : undefined;
  if (!rival || !team) return null;
  const cast = [self, rival].filter((p) => p.avatarUrl).map((p) => p.id);
  return { text: `${self.name} taunting ${rival.name} from ${team.name} after winning the last game`, cast };
}

const MAX_CAST = 2;

/** Lowercase, without accents, so "Cecí" in a description finds Ceci. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether a description names this person as a whole word ("Ale" in "Gaby and Ale dance", not in "Alex"). */
function mentions(description: string, name: string): boolean {
  const escaped = fold(name.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped.length > 0 && new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(fold(description));
}

/**
 * People the description names who aren't picked. The video AI only knows the picked characters' looks, so anyone
 * else it is asked to show comes out made up.
 */
function MissingFromCast({ prompt, cast, show }: { prompt: string; cast: PlayerId[]; show: Show }) {
  const missing = show.players.filter((p) => !cast.includes(p.id) && mentions(prompt, p.name));
  if (missing.length === 0) return null;
  const names = missing.map((p) => p.name).join(' and ');
  const pickable = missing.some((p) => p.avatarUrl) && cast.length < MAX_CAST;
  return (
    <p className="rounded-2xl border-2 border-ink bg-gold px-3 py-2 text-sm font-semibold">
      {names} {missing.length > 1 ? 'are' : 'is'} in your description but not picked, so the video will make up how they look.{' '}
      {pickable ? 'Pick them below to use their character.' : cast.length >= MAX_CAST ? 'Only two characters can star in one video.' : "They don't have a character yet."}
    </p>
  );
}

/** Everyone at the party with a character, who can star in the video: you first, then your team, then team by team. */
function candidatesOf(self: Player, show: Show): Player[] {
  const order = (p: Player) => (p.id === self.id ? -2 : p.teamId === self.teamId ? -1 : (show.teamById.get(p.teamId!)?.sortOrder ?? Infinity));
  return show.players.filter((p) => p.avatarUrl).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

/** What the form starts with: empty, or an earlier request brought back to change and send again. */
type Draft = { prompt: string; cast: PlayerId[] };

/** An earlier request as a draft: its description, and whoever in its cast still has a character. */
const draftOf = (item: SuperCelebration, show: Show): Draft => ({ prompt: item.prompt, cast: item.cast.filter((id) => show.players.some((p) => p.id === id && p.avatarUrl)) });

function NewCelebration({ self, show, draft }: { self: Player; show: Show; draft: Draft | null }) {
  const create = useApi('createSuperCelebration');
  const [prompt, setPrompt] = useState(draft?.prompt ?? '');
  // Starring yourself to begin with, if you have a character; tap anyone to swap them in.
  const [cast, setCast] = useState<PlayerId[]>(() => draft?.cast ?? (self.avatarUrl ? [self.id] : []));
  const colorOf = (p: Player) => (p.teamId ? show.teamById.get(p.teamId)?.color : undefined);
  const candidates = candidatesOf(self, show);
  const toggle = (id: PlayerId) => setCast((now) => (now.includes(id) ? now.filter((other) => other !== id) : now.length < MAX_CAST ? [...now, id] : now));
  // Picked once, so the taunt doesn't change target while the page is open.
  const [ideas] = useState<Idea[]>(() => [tauntIdea(self, show), ...IDEAS.map((text) => ({ text }))].filter((idea) => idea !== null));
  const useIdea = (idea: Idea) => {
    setPrompt(idea.text);
    if (idea.cast?.length) setCast(idea.cast);
  };

  return (
    <Panel className="flex flex-col gap-4">
      <Field label="What's the celebration?" hint="Describe the place and what happens. The video is about 6 seconds.">
        <TextArea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={SUPER_CELEBRATION_PROMPT_MAX} placeholder={IDEAS[0]} autoFocus={draft !== null} />
      </Field>
      <MissingFromCast prompt={prompt} cast={cast} show={show} />
      <div className="flex flex-wrap gap-1.5">
        {ideas.map((idea) => (
          <button key={idea.text} type="button" onClick={() => useIdea(idea)} className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-left text-sm font-semibold">
            {idea.text}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-display text-xl">Who's in it?</p>
        <p className="-mt-1.5 text-sm font-semibold text-ink-soft">Pick one or two characters. It doesn't have to be you.</p>
        <div className="grid grid-cols-4 gap-2">
          {candidates.map((person) => {
            const place = cast.indexOf(person.id);
            const full = place < 0 && cast.length >= MAX_CAST;
            return (
              <button
                key={person.id}
                type="button"
                aria-pressed={place >= 0}
                disabled={full}
                onClick={() => toggle(person.id)}
                className={cn(
                  'relative flex min-w-0 flex-col items-center gap-1 rounded-2xl border-[2.5px] border-ink p-1.5',
                  place >= 0 ? 'bg-gold shadow-hard-sm' : 'bg-paper',
                  full && 'opacity-40',
                )}
              >
                <Avatar player={person} color={colorOf(person)} size="3.25rem" />
                <span className="w-full truncate text-center text-sm font-semibold">{person.id === self.id ? 'You' : person.name}</span>
                {place >= 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full border-2 border-ink bg-pumpkin font-display text-sm leading-none">
                    {place + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <ErrorNote error={create.error} />
      <Button
        variant="grape"
        size="lg"
        block
        disabled={create.isPending || prompt.trim().length < 3 || cast.length === 0}
        onClick={() =>
          create.mutate(
            { body: { prompt: prompt.trim(), cast } },
            // Up to where its progress shows, and where "Your video is ready!" will appear.
            { onSuccess: () => (setPrompt(''), window.scrollTo({ top: 0, behavior: 'smooth' })) },
          )
        }
      >
        <Clapperboard className="size-6" strokeWidth={2.75} />
        {create.isPending ? 'Sending…' : 'Make my celebration'}
      </Button>
      <p className="text-center text-sm font-semibold text-ink-soft">It takes a few minutes. You can leave this page; it keeps going.</p>
    </Panel>
  );
}

function Status({ item }: { item: SuperCelebration }) {
  switch (item.job.status) {
    case 'queued':
      return (
        <Chip className="bg-oat">
          <Hourglass className="size-4" strokeWidth={3} />
          {item.job.ahead === 0 ? 'Next in line' : `Waiting in line · ${item.job.ahead} ahead`}
        </Chip>
      );
    case 'generating':
      return <Chip className="animate-pulse-hot bg-sky">🎬 Filming… usually 1–3 minutes</Chip>;
    case 'ready':
      return <Chip className="bg-leaf">Ready!</Chip>;
    case 'failed':
      return <Chip className="bg-cranberry text-white">Didn't work</Chip>;
  }
}

/**
 * Books a ready video on the TV. "On the TV" only while its booking lasts: once it has played, it can be sent again.
 * A refusal (a game is on) shows above the button.
 */
function SendToTv({ item, onTv, enabled, onSent, className }: { item: SuperCelebration; onTv: boolean; enabled: boolean; onSent?: () => void; className?: string }) {
  const send = useApi('showSuperCelebration');
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <ErrorNote error={send.error} />
      <Button variant="go" block disabled={onTv || send.isPending || !enabled} onClick={() => send.mutate({ params: { id: item.id } }, { onSuccess: onSent })}>
        <Tv className="size-5" strokeWidth={2.75} />
        {onTv ? 'On the TV' : 'Send to the TV'}
      </Button>
    </div>
  );
}

function CelebrationCard({
  item,
  state,
  show,
  self,
  onTv,
  onEdit,
}: {
  item: SuperCelebration;
  state: SuperCelebrationState;
  show: Show;
  self: Player;
  onTv: boolean;
  onEdit: (item: SuperCelebration) => void;
}) {
  const remove = useApi('deleteSuperCelebration');
  const retry = useApi('createSuperCelebration');
  const [confirmSheet, ask] = useConfirm();
  const params = { id: item.id };
  const busyElsewhere =
    item.playerId === self.id && state.items.some((other) => other.playerId === self.id && (other.job.status === 'queued' || other.job.status === 'generating'));

  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Status item={item} />
        <span className="text-sm font-semibold text-ink-soft">
          Starring {castNames(item.cast, show)}
          {item.playerId !== self.id && ` · asked by ${castNames([item.playerId], show)}`}
        </span>
      </div>
      <p className="font-semibold">“{item.prompt}”</p>
      {item.job.status === 'generating' && <div className="aspect-video w-full animate-shimmer rounded-2xl border-[3px] border-ink shimmer" />}
      {item.job.status === 'ready' && (
        <video src={item.job.videoUrl} controls playsInline preload="metadata" className="aspect-video w-full rounded-2xl border-[3px] border-ink bg-ink" />
      )}
      {item.job.status === 'failed' && <ErrorNote error={new Error(item.job.error)} />}
      <ErrorNote error={remove.error ?? retry.error} />
      <div className="flex flex-wrap items-end gap-2">
        {item.job.status === 'ready' && <SendToTv item={item} onTv={onTv} enabled={state.enabled} onSent={() => markSeen(item.id)} className="flex-1" />}
        {item.job.status === 'failed' && item.playerId === self.id && (
          <>
            <Button variant="grape" className="flex-1" disabled={busyElsewhere || !state.enabled} onClick={() => onEdit(item)}>
              <Pencil className="size-5" strokeWidth={2.75} />
              Edit and try again
            </Button>
            {/* Retrying unchanged only makes sense when Google's filters didn't refuse it. */}
            {!item.job.blocked && (
              <Button
                variant="plain"
                className="flex-1"
                disabled={retry.isPending || busyElsewhere || !state.enabled}
                onClick={() => retry.mutate({ body: { prompt: item.prompt, cast: item.cast } })}
              >
                <RotateCcw className="size-5" strokeWidth={2.75} />
                Try again
              </Button>
            )}
          </>
        )}
        {item.job.status === 'queued' && (
          <Button variant="plain" className="flex-1" disabled={remove.isPending} onClick={() => remove.mutate({ params })}>
            <X className="size-5" strokeWidth={3} />
            Cancel
          </Button>
        )}
        {(item.job.status === 'ready' || item.job.status === 'failed') && (
          <Button
            variant="plain"
            size="icon"
            aria-label="Delete"
            disabled={remove.isPending}
            onClick={() =>
              ask({ title: 'Delete this celebration?', body: 'The video is gone for good.', confirm: 'Delete', variant: 'danger', onConfirm: () => remove.mutate({ params }) })
            }
          >
            <Trash2 className="size-5" strokeWidth={2.75} />
          </Button>
        )}
      </div>
      {confirmSheet}
    </Panel>
  );
}

const SEEN_KEY = 'playgiving.seenCelebrations';

/** The ready videos this phone has already shown off (previewed, sent, or waved away), so their banner stays gone. */
function seenIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function markSeen(id: string): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([id, ...seenIds().filter((other) => other !== id)].slice(0, 50)));
  } catch {
    // Private browsing: the banner simply shows again next visit.
  }
}

/**
 * Your newest video, once it is ready and you haven't looked at it yet. The page sits at its top while a video is
 * made, far from the video's card, so this says it's done right there, and previews it with a way to the TV.
 */
function ReadyBanner({ item, state, show, onTv }: { item: SuperCelebration; state: SuperCelebrationState; show: Show; onTv: boolean }) {
  const [previewing, setPreviewing] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const done = () => (markSeen(item.id), setDismissed(true));
  if (item.job.status !== 'ready') return null;
  return (
    <>
      {/* The sheet outlives the banner, so it can slide away after a send. */}
      {!dismissed && (
        <Panel className="relative flex flex-col gap-3 bg-leaf">
          <div className="flex items-center gap-3 pr-12">
            <span className="text-4xl" aria-hidden>
              🎉
            </span>
            <div className="min-w-0">
              <p className="font-display text-2xl leading-tight">Your video is ready!</p>
              <p className="text-sm font-semibold">Starring {castNames(item.cast, show)}</p>
            </div>
          </div>
          <Button variant="grape" block onClick={() => setPreviewing(true)}>
            <Play className="size-5" strokeWidth={2.75} />
            Preview
          </Button>
          <Button variant="plain" size="icon" aria-label="Dismiss" onClick={done} className="absolute top-3 right-3">
            <X className="size-5" strokeWidth={3} />
          </Button>
        </Panel>
      )}
      <Sheet open={previewing} onClose={() => (setPreviewing(false), done())} title="Your celebration">
        <div className="flex flex-col gap-3">
          <video src={item.job.videoUrl} controls autoPlay playsInline className="aspect-video w-full rounded-2xl border-[3px] border-ink bg-ink" />
          <p className="text-sm font-semibold text-ink-soft">Starring {castNames(item.cast, show)}</p>
          <p className="font-semibold">“{item.prompt}”</p>
          <SendToTv item={item} onTv={onTv} enabled={state.enabled} onSent={() => (setPreviewing(false), done())} />
        </div>
      </Sheet>
    </>
  );
}

/**
 * Your newest video, when it couldn't be made and you haven't seen why yet. Shown at the top, where you wait for it,
 * with Google's reason in plain words and a way to change the request and send it again.
 */
function FailedBanner({ item, onEdit }: { item: SuperCelebration; onEdit: (item: SuperCelebration) => void }) {
  const [dismissed, setDismissed] = useState(false);
  if (item.job.status !== 'failed' || dismissed) return null;
  return (
    <Panel className="relative flex flex-col gap-3 bg-cranberry text-white">
      <div className="flex items-start gap-3 pr-12">
        <span className="text-4xl" aria-hidden>
          {item.job.blocked ? '🙈' : '😬'}
        </span>
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight">Your video couldn't be made</p>
          <p className="text-sm font-semibold">{item.job.error}</p>
        </div>
      </div>
      <Button variant="plain" block onClick={() => onEdit(item)}>
        <Pencil className="size-5" strokeWidth={2.75} />
        Edit and try again
      </Button>
      <Button variant="plain" size="icon" aria-label="Dismiss" onClick={() => (markSeen(item.id), setDismissed(true))} className="absolute top-3 right-3">
        <X className="size-5" strokeWidth={3} />
      </Button>
    </Panel>
  );
}

/**
 * Super celebrations (experimental): a player picks one or two characters and describes a scene, the
 * video AI films them celebrating in it, and once they like it, they send it to the TV.
 */
export function CelebratePage() {
  const self = useSelf();
  const show = useShow();
  const state = useSuperCelebrations().data;
  // Bookings end on their own, without a message from the server, so the page keeps time to notice.
  const now = useServerNow(1000);
  // An earlier request brought back into the form; `key` gives the form a fresh start each time.
  const [draft, setDraft] = useState<(Draft & { key: number }) | null>(null);
  if (!show || !state) return <Loading />;

  const edit = (item: SuperCelebration) => {
    markSeen(item.id);
    setDraft({ ...draftOf(item, show), key: Date.now() });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const inTheWorks = state.items.some((item) => item.playerId === self.id && (item.job.status === 'queued' || item.job.status === 'generating'));
  const onTv = new Set(state.onAir.filter((booking) => booking.endsAt > now).map((booking) => booking.id));
  const newest = state.items.find((item) => item.playerId === self.id);
  const fresh = newest && (newest.job.status === 'ready' || newest.job.status === 'failed') && !seenIds().includes(newest.id) ? newest : null;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <Link to="/" className="inline-flex min-h-12 items-center gap-1 self-start font-display text-xl text-cream ink-outline">
        <ChevronLeft className="size-6" strokeWidth={3.5} />
        Home
      </Link>
      <SectionTitle className="text-4xl">Super celebration</SectionTitle>
      <p className="ink-outline font-display text-lg text-cream">
        A generated video of characters having a celebration moment. Watch it here, then send it to the TV for everyone.
      </p>

      {fresh &&
        state.available &&
        (fresh.job.status === 'ready' ? (
          <ReadyBanner key={fresh.id} item={fresh} state={state} show={show} onTv={onTv.has(fresh.id)} />
        ) : (
          <FailedBanner key={fresh.id} item={fresh} onEdit={edit} />
        ))}

      {!state.available ? (
        <Empty emoji="🎬" title="The video AI is off tonight">
          The host needs to add a Google AI Studio key to the server.
        </Empty>
      ) : !state.enabled ? (
        <Empty emoji="🎬" title="Super celebrations are off">
          The host turned them off for now.
        </Empty>
      ) : !show.players.some((p) => p.avatarUrl) ? (
        <Empty emoji="🎨" title="Nobody has a character yet">
          The video stars characters from the party. Tap your picture on the Home tab to make yours.
        </Empty>
      ) : inTheWorks ? (
        <p className="rounded-2xl border-2 border-dashed border-cream/60 px-3 py-2 font-semibold text-cream">
          Your celebration is in the works. You can make another once it's done.
        </p>
      ) : (
        <NewCelebration key={draft?.key ?? 0} self={self} show={show} draft={draft} />
      )}

      {state.items.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle>{self.role === 'admin' ? 'Everyone’s celebrations' : 'Your celebrations'}</SectionTitle>
          <ul className="flex flex-col gap-3">
            {state.items.map((item) => (
              <li key={item.id}>
                <CelebrationCard item={item} state={state} show={show} self={self} onTv={onTv.has(item.id)} onEdit={edit} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The way into super celebrations from the Home tab, when they are on. */
export function CelebrateCard() {
  const state = useSuperCelebrations().data;
  if (!state?.available || !state.enabled) return null;
  return (
    <Link to="/celebrate" className="block active:scale-[0.98]">
      <Panel className="flex items-center gap-3 bg-grape text-white">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-gold text-3xl" aria-hidden>
          🎬
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl leading-tight">Super celebration</h2>
          <p className="font-semibold text-white/85">An AI victory video of anyone at the party, on the TV</p>
        </div>
      </Panel>
    </Link>
  );
}
