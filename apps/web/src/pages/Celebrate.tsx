import { SUPER_CELEBRATION_PROMPT_MAX, type Player, type PlayerId, type SuperCelebration, type SuperCelebrationState } from '@playgiving/shared';
import { ChevronLeft, Clapperboard, Hourglass, RotateCcw, Trash2, Tv, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useApi, useShow, useSuperCelebrations, type Show } from '../api/queries.ts';
import { useSelf } from '../api/session.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { cn } from '../ui/cn.ts';
import { useConfirm } from '../ui/Confirm.tsx';
import { ErrorNote, Field, TextArea } from '../ui/fields.tsx';
import { Empty, Loading } from '../ui/misc.tsx';
import { Chip, Panel, SectionTitle } from '../ui/Panel.tsx';
import { castNames } from '../stage/SuperCelebrationTakeover.tsx';

const IDEAS = [
  'Surfing a giant wave of gravy while the crowd goes wild',
  'Lifting the winners’ trophy on a parade float of pies',
  'Dancing on top of a giant turkey as fireworks go off',
];

const MAX_CAST = 2;

/** Everyone at the party with a character, who can star in the video: you first, then your team, then team by team. */
function candidatesOf(self: Player, show: Show): Player[] {
  const order = (p: Player) => (p.id === self.id ? -2 : p.teamId === self.teamId ? -1 : (show.teamById.get(p.teamId!)?.sortOrder ?? Infinity));
  return show.players.filter((p) => p.avatarUrl).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

function NewCelebration({ self, show }: { self: Player; show: Show }) {
  const create = useApi('createSuperCelebration');
  const [prompt, setPrompt] = useState('');
  // Starring yourself to begin with, if you have a character; tap anyone to swap them in.
  const [cast, setCast] = useState<PlayerId[]>(() => (self.avatarUrl ? [self.id] : []));
  const colorOf = (p: Player) => (p.teamId ? show.teamById.get(p.teamId)?.color : undefined);
  const candidates = candidatesOf(self, show);
  const toggle = (id: PlayerId) => setCast((now) => (now.includes(id) ? now.filter((other) => other !== id) : now.length < MAX_CAST ? [...now, id] : now));

  return (
    <Panel className="flex flex-col gap-4">
      <Field label="What's the celebration?" hint="Describe the place and what happens. The video is about 6 seconds.">
        <TextArea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={SUPER_CELEBRATION_PROMPT_MAX} placeholder={IDEAS[0]} />
      </Field>
      <div className="flex flex-wrap gap-1.5">
        {IDEAS.map((idea) => (
          <button key={idea} type="button" onClick={() => setPrompt(idea)} className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-left text-sm font-semibold">
            {idea}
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
        onClick={() => create.mutate({ body: { prompt: prompt.trim(), cast } }, { onSuccess: () => setPrompt('') })}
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

function CelebrationCard({ item, state, show, self }: { item: SuperCelebration; state: SuperCelebrationState; show: Show; self: Player }) {
  const remove = useApi('deleteSuperCelebration');
  const send = useApi('showSuperCelebration');
  const retry = useApi('createSuperCelebration');
  const [confirmSheet, ask] = useConfirm();
  const params = { id: item.id };
  const booked = state.onAir.some((b) => b.id === item.id);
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
      <ErrorNote error={remove.error ?? send.error ?? retry.error} />
      <div className="flex flex-wrap gap-2">
        {item.job.status === 'ready' && (
          <Button variant="go" className="flex-1" disabled={booked || send.isPending || !state.enabled} onClick={() => send.mutate({ params })}>
            <Tv className="size-5" strokeWidth={2.75} />
            {booked ? 'On the TV' : 'Send to the TV'}
          </Button>
        )}
        {item.job.status === 'failed' && item.playerId === self.id && (
          <Button
            variant="grape"
            className="flex-1"
            disabled={retry.isPending || busyElsewhere || !state.enabled}
            onClick={() => retry.mutate({ body: { prompt: item.prompt, cast: item.cast } })}
          >
            <RotateCcw className="size-5" strokeWidth={2.75} />
            Try again
          </Button>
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

/**
 * Super celebrations (experimental): a player picks one or two characters and describes a scene, the
 * video AI films them celebrating in it, and once they like it, they send it to the TV.
 */
export function CelebratePage() {
  const self = useSelf();
  const show = useShow();
  const state = useSuperCelebrations().data;
  if (!show || !state) return <Loading />;

  const inTheWorks = state.items.some((item) => item.playerId === self.id && (item.job.status === 'queued' || item.job.status === 'generating'));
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
        <NewCelebration self={self} show={show} />
      )}

      {state.items.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle>{self.role === 'admin' ? 'Everyone’s celebrations' : 'Your celebrations'}</SectionTitle>
          <ul className="flex flex-col gap-3">
            {state.items.map((item) => (
              <li key={item.id}>
                <CelebrationCard item={item} state={state} show={show} self={self} />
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
