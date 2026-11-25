import { JOIN_MESSAGE_MAX, type Settings } from '@playgiving/shared';
import { Minus, Music, Plus, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApi, useHealth, useSettings } from '../../api/queries.ts';
import { ordinal } from '../../lib/text.ts';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote, Field, TextArea, TextInput } from '../../ui/fields.tsx';
import { Loading } from '../../ui/misc.tsx';
import { Panel, SectionTitle } from '../../ui/Panel.tsx';
import { SongPicker } from '../../ui/SongPicker.tsx';
import { PartyPhotos } from './PartyPhotos.tsx';
import { ResetScores } from './ResetScores.tsx';
import { ThemePicker } from './ThemePicker.tsx';

const MAX_PLACES = 12;
const MAX_POINTS = 1000;

/** Spells out what the table means with the host's own numbers, so it updates as they edit. */
function PointsExample({ pointsByRank }: { pointsByRank: number[] }) {
  const [first = 0, second = 0] = pointsByRank;
  const pts = (n: number) => `${n} point${n === 1 ? '' : 's'}`;
  return (
    <ul className="flex flex-col gap-1.5 rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">
      <li>
        In every game, the 1st-place team gets <span className="text-ink">{pts(first)}</span>
        {pointsByRank.length > 1 && (
          <>
            {' '}
            and the 2nd-place team gets <span className="text-ink">{pts(second)}</span>
          </>
        )}
        .
      </li>
      <li>Teams that tie share the place and both get its points. The next team skips a place (two teams tied for 1st, then 3rd).</li>
      <li>Places below the last one listed get 0 points.</li>
      <li>Changing these updates the scores of games already played.</li>
    </ul>
  );
}

/** The fields this form edits; the songs and the party photos' switch save on their own, right away. */
type Draft = Omit<Settings, SongSlot | 'podiumPhotos'>;
const toDraft = ({ defaultMusic: _default, podiumMusic: _podium, lobbyMusic: _lobby, tourMusic: _tour, podiumPhotos: _photos, ...rest }: Settings): Draft => rest;

function SettingsForm({ settings }: { settings: Settings }) {
  const update = useApi('updateSettings');
  const videosOff = useHealth().data?.aiVideos === false;
  const [draft, setDraft] = useState(() => toDraft(settings));
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(settings));
  const setPoints = (pointsByRank: number[]) => setDraft({ ...draft, pointsByRank });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update.mutate({ body: draft }, { onSuccess: (saved) => setDraft(toDraft(saved)) });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <Panel className="flex flex-col gap-4">
        <Field label="Event title" hint="The big wobbly title on the TV.">
          <TextInput value={draft.eventTitle} onChange={(e) => setDraft({ ...draft, eventTitle: e.target.value })} maxLength={60} />
        </Field>
        <Field label="The prize" hint="Shown on the winner podium.">
          <TextArea value={draft.prizeText} onChange={(e) => setDraft({ ...draft, prizeText: e.target.value })} maxLength={200} rows={3} placeholder="First pick of the pies" />
        </Field>
        <Field label="Reaction cooldown" hint="Seconds each phone waits between reactions on the TV. 0 means no wait.">
          <div className="flex items-center gap-3">
            <TextInput
              type="number"
              inputMode="numeric"
              min={0}
              max={600}
              value={draft.reactionCooldownSec}
              onChange={(e) => setDraft({ ...draft, reactionCooldownSec: Math.min(600, Math.max(0, Math.floor(Number(e.target.value) || 0))) })}
              className="flex-1 text-center font-display text-2xl"
            />
            <span className="font-semibold text-ink-soft">sec</span>
          </div>
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] border-ink bg-paper p-3">
          <input
            type="checkbox"
            checked={draft.superCelebrations}
            onChange={(e) => setDraft({ ...draft, superCelebrations: e.target.checked })}
            className="mt-1 size-6 shrink-0 accent-pumpkin"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-display text-xl">Super celebrations (experimental)</span>
            <span className="text-sm font-semibold text-ink-soft">
              Players can make a short AI video of their character celebrating, and send it to the TV, where it plays full screen. Each video is billed to the server's Google AI
              Studio key.
            </span>
            {videosOff && <span className="text-sm font-semibold text-cranberry">The server has no GEMINI_API_KEY, so nobody can make one yet.</span>}
          </span>
        </label>
      </Panel>

      <Panel className="flex flex-col gap-3">
        <div>
          <h2 className="text-2xl">Points by place</h2>
          <p className="text-ink-soft">
            Every game hands out points the same way: each team gets the points for the place it finished in that game. Set how many points each place is worth here, and they add
            up on the leaderboard.
          </p>
        </div>
        <PointsExample pointsByRank={draft.pointsByRank} />
        <ol className="flex flex-col gap-2">
          {draft.pointsByRank.map((points, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="w-14 font-display text-2xl">{ordinal(i + 1)}</span>
              <TextInput
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_POINTS}
                value={points}
                aria-label={`Points for ${ordinal(i + 1)} place`}
                onChange={(e) => setPoints(draft.pointsByRank.map((p, k) => (k === i ? Math.min(MAX_POINTS, Math.max(0, Math.floor(Number(e.target.value) || 0))) : p)))}
                className="flex-1 text-center font-display text-2xl"
              />
              <span className="font-semibold text-ink-soft">pts</span>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="plain" size="sm" disabled={draft.pointsByRank.length <= 1} onClick={() => setPoints(draft.pointsByRank.slice(0, -1))}>
            <Minus className="size-4" strokeWidth={3.5} />
            Remove place
          </Button>
          <Button variant="plain" size="sm" disabled={draft.pointsByRank.length >= MAX_PLACES} onClick={() => setPoints([...draft.pointsByRank, 0])}>
            <Plus className="size-4" strokeWidth={3.5} />
            Add place
          </Button>
        </div>
      </Panel>

      <Panel className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl">Joining the party</h2>
          <p className="text-ink-soft">For a party on your own Wi-Fi: guests scan the TV to get online, then log in.</p>
        </div>
        <Field label="Wi-Fi name" hint="Shown in the TV lobby with a QR code that joins it. Leave it empty to show nothing.">
          <TextInput value={draft.wifiName} onChange={(e) => setDraft({ ...draft, wifiName: e.target.value })} maxLength={32} autoComplete="off" placeholder="Party House" />
        </Field>
        <Field label="Wi-Fi password" hint="Everyone in the room sees it on the TV. Leave it empty for an open network.">
          <TextInput
            value={draft.wifiPassword}
            onChange={(e) => setDraft({ ...draft, wifiPassword: e.target.value })}
            maxLength={63}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </Field>
        <Field label="Message on the TV" hint={`Shown under the game's address, after the Wi-Fi. ${draft.joinMessage.length}/${JOIN_MESSAGE_MAX}`}>
          <TextArea
            value={draft.joinMessage}
            onChange={(e) => setDraft({ ...draft, joinMessage: e.target.value })}
            maxLength={JOIN_MESSAGE_MAX}
            rows={2}
            className="min-h-20"
            placeholder="Grab a plate, then pick your name!"
          />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] border-ink bg-paper p-3">
          <input
            type="checkbox"
            checked={draft.pickNameAtLogin}
            onChange={(e) => setDraft({ ...draft, pickNameAtLogin: e.target.checked })}
            className="mt-1 size-6 shrink-0 accent-pumpkin"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-display text-xl">Pick your name at login</span>
            <span className="text-sm font-semibold text-ink-soft">
              After the room name, guests choose themselves from a list of everyone's names, so they only need the room and their PIN. Anyone who knows the room name can see the
              list.
            </span>
          </span>
        </label>
      </Panel>

      <div className="flex flex-col gap-3 lg:col-span-2">
        <ErrorNote error={update.error} />
        <Button type="submit" variant="go" size="lg" className="self-center" disabled={!dirty || update.isPending || !draft.eventTitle.trim()}>
          <Save className="size-6" strokeWidth={2.75} />
          {update.isPending ? 'Saving…' : dirty ? 'Save settings' : 'Saved'}
        </Button>
      </div>
    </form>
  );
}

type SongSlot = 'defaultMusic' | 'podiumMusic' | 'lobbyMusic' | 'tourMusic';

/** The songs Settings holds, each with its own panel and routes. */
const SONGS = {
  defaultMusic: {
    title: 'Default song',
    blurb: 'Plays in every game that has no song of its own. A game can still pick its own song, or turn music off.',
    remove: 'Remove the default song',
    routes: { upload: 'uploadDefaultMusic', link: 'setDefaultMusicLink', remove: 'deleteDefaultMusic' },
  },
  podiumMusic: {
    title: 'Podium song',
    blurb: 'Plays on the TV while the podium shows the winners. With no song here, the podium plays no music.',
    remove: 'Remove the podium song',
    routes: { upload: 'uploadPodiumMusic', link: 'setPodiumMusicLink', remove: 'deletePodiumMusic' },
  },
  lobbyMusic: {
    title: 'Lobby song',
    blurb: 'Plays on the TV in the lobby, between games. With no song here, the lobby is quiet.',
    remove: 'Remove the lobby song',
    routes: { upload: 'uploadLobbyMusic', link: 'setLobbyMusicLink', remove: 'deleteLobbyMusic' },
  },
  tourMusic: {
    title: 'Tour song',
    blurb: 'Plays on the TV while it shows how to use the app. With no song here, the tour is quiet.',
    remove: 'Remove the tour song',
    routes: { upload: 'uploadTourMusic', link: 'setTourMusicLink', remove: 'deleteTourMusic' },
  },
} as const;

function SettingsSong({ slot, settings }: { slot: SongSlot; settings: Settings }) {
  const song = SONGS[slot];
  const upload = useApi(song.routes.upload);
  const link = useApi(song.routes.link);
  const remove = useApi(song.routes.remove);
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl">
        <Music className="size-6" strokeWidth={2.75} />
        {song.title}
      </h2>
      <p className="text-ink-soft">{song.blurb}</p>
      <SongPicker
        song={settings[slot]}
        busy={upload.isPending || link.isPending || remove.isPending}
        error={upload.error ?? link.error ?? remove.error}
        removeLabel={song.remove}
        onFile={(file) => upload.mutate({ body: file })}
        onLink={(url, done) => link.mutate({ body: { url } }, { onSuccess: done })}
        onRemove={() => remove.mutate({})}
      />
    </Panel>
  );
}

export function SettingsPage() {
  const settings = useSettings().data;
  if (!settings) return <Loading />;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <SectionTitle className="text-4xl">Settings</SectionTitle>
      <ThemePicker />
      <SettingsForm settings={settings} />
      <SettingsSong slot="defaultMusic" settings={settings} />
      <SettingsSong slot="podiumMusic" settings={settings} />
      <SettingsSong slot="lobbyMusic" settings={settings} />
      <SettingsSong slot="tourMusic" settings={settings} />
      <PartyPhotos settings={settings} />
      <ResetScores />
    </div>
  );
}
