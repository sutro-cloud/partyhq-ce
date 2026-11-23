import type { Song, SongAudio } from '@playgiving/shared';
import { Link2, MonitorPlay, Music, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from './Button.tsx';
import { cn } from './cn.ts';
import { ErrorNote, TextInput } from './fields.tsx';
import { FileDrop } from './FileDrop.tsx';

const AUDIO_NOTE = {
  downloading: () => 'Getting the audio from YouTube…',
  ready: () => 'Audio downloaded: plays from the party server.',
  failed: (audio: SongAudio) => `${audio.state === 'failed' ? audio.error : ''} Until then it plays in YouTube's player in the TV's corner.`,
} satisfies Record<SongAudio['state'], (audio: SongAudio) => string>;

/** A song as it reads to the host: an uploaded file's name, or a YouTube video and whether its audio is here. */
export function SongPreview({ song }: { song: Song }) {
  if (song.kind === 'file') {
    return (
      <>
        <p className="truncate font-display text-lg">{song.name}</p>
        <audio src={song.url} controls loop className="w-full" />
      </>
    );
  }
  return (
    <a href={`https://www.youtube.com/watch?v=${song.youtubeId}`} target="_blank" rel="noreferrer" className="flex items-center gap-3">
      <img src={`https://i.ytimg.com/vi/${song.youtubeId}/mqdefault.jpg`} alt="" className="h-14 w-24 shrink-0 rounded-lg border-2 border-ink object-cover" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-display text-lg">
          <MonitorPlay className="size-5" strokeWidth={2.5} />
          YouTube video
        </span>
        <span className={cn('block text-sm', song.audio.state === 'failed' ? 'font-semibold text-cranberry' : 'text-ink-soft')}>{AUDIO_NOTE[song.audio.state](song.audio)}</span>
      </span>
    </a>
  );
}

/**
 * Picks a song: upload a file, or paste a YouTube link. Shows the current one with a way to
 * remove it. The game editor and the default song in Settings both use it.
 */
export function SongPicker({
  song,
  busy,
  error,
  removeLabel,
  onFile,
  onLink,
  onRemove,
}: {
  song: Song | null;
  busy: boolean;
  error: unknown;
  removeLabel: string;
  onFile: (file: File) => void;
  onLink: (url: string, done: () => void) => void;
  onRemove: () => void;
}) {
  const [link, setLink] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (link.trim()) onLink(link.trim(), () => setLink(''));
  };
  return (
    <div className="flex flex-col gap-3">
      {song && (
        <div className="flex flex-col gap-2 rounded-2xl border-[3px] border-ink bg-paper p-3">
          <SongPreview song={song} />
          <Button variant="plain" size="sm" disabled={busy} onClick={onRemove}>
            <Trash2 className="size-4" strokeWidth={2.75} />
            {removeLabel}
          </Button>
        </div>
      )}
      <FileDrop
        kind="music"
        label={song ? 'Upload a different song' : 'Upload a song'}
        hint="MP3, M4A, MP4, WAV or OGG."
        icon={<Music className="size-6" strokeWidth={2.75} />}
        busy={busy}
        onFile={onFile}
      />
      {/* A form of its own, so Enter here never submits the page around it. */}
      <form onSubmit={submit} className="flex items-stretch gap-2">
        <TextInput
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="…or paste a YouTube link"
          aria-label="YouTube link for the song"
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="plain" disabled={busy || !link.trim()}>
          <Link2 className="size-5" strokeWidth={2.75} />
          Use link
        </Button>
      </form>
      <ErrorNote error={error} />
    </div>
  );
}
