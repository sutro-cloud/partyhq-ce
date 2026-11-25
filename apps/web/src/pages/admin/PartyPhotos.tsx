import { GALLERY_MAX_PHOTOS, type Settings } from '@playgiving/shared';
import { ImagePlus, Images, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useApi, useGallery } from '../../api/queries.ts';
import { useConfirm } from '../../ui/Confirm.tsx';
import { FileDrop } from '../../ui/FileDrop.tsx';
import { ErrorNote } from '../../ui/fields.tsx';
import { Panel } from '../../ui/Panel.tsx';

/**
 * Uploads photos one after another, so a phone picking 30 photos at once neither floods the Wi-Fi
 * nor the server. More can be added while it runs; a failed one is listed and the rest carry on.
 * Photos past the room's limit are skipped here, with one note, instead of each being refused.
 */
function useUploadQueue(stored: number) {
  const upload = useApi('uploadGalleryPhoto');
  const waiting = useRef<File[]>([]);
  const running = useRef(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [failures, setFailures] = useState<string[]>([]);
  const [skipped, setSkipped] = useState(0);

  const run = async () => {
    if (running.current) return;
    running.current = true;
    while (waiting.current.length > 0) {
      const file = waiting.current.shift()!;
      try {
        await upload.mutateAsync({ body: file });
      } catch (error) {
        setFailures((list) => [...list, `${file.name}: ${error instanceof Error ? error.message : 'upload failed'}`]);
      }
      setProgress((p) => ({ ...p, done: p.done + 1 }));
    }
    running.current = false;
    setProgress({ done: 0, total: 0 });
  };

  const add = (file: File) => {
    const queued = waiting.current.length + (running.current ? 1 : 0);
    if (queued === 0) {
      setFailures([]);
      setSkipped(0);
    }
    if (stored + queued >= GALLERY_MAX_PHOTOS) return setSkipped((n) => n + 1);
    waiting.current.push(file);
    setProgress((p) => ({ ...p, total: p.total + 1 }));
    void run();
  };

  return { add, progress, failures, skipped };
}

/** The host's party photos: upload, delete, and whether the TV podium floats them behind the winners. */
export function PartyPhotos({ settings }: { settings: Settings }) {
  const photos = useGallery().data ?? [];
  const update = useApi('updateSettings');
  const remove = useApi('deleteGalleryPhoto');
  const { add, progress, failures, skipped } = useUploadQueue(photos.length);
  const [confirmSheet, ask] = useConfirm();
  const uploading = progress.total > 0;
  const full = photos.length >= GALLERY_MAX_PHOTOS;

  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-2xl">
        <Images className="size-6" strokeWidth={2.75} />
        Party photos
      </h2>
      <p className="text-ink-soft">Photos from the party for the TV. The server keeps a smaller copy of each one, sized for the TV, and deletes the full-size original.</p>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] border-ink bg-paper p-3">
        <input
          type="checkbox"
          checked={settings.podiumPhotos}
          disabled={update.isPending}
          onChange={(e) => update.mutate({ body: { podiumPhotos: e.target.checked } })}
          className="mt-1 size-6 shrink-0 accent-pumpkin"
        />
        <span className="flex flex-col gap-0.5">
          <span className="font-display text-xl">Float them behind the podium</span>
          <span className="text-sm font-semibold text-ink-soft">The TV podium drifts these photos across its background while it shows the winners.</span>
          {settings.podiumPhotos && photos.length === 0 && <span className="text-sm font-semibold text-cranberry">Add some photos to see them there.</span>}
        </span>
      </label>
      <ErrorNote error={update.error} />

      {full ? (
        <p className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">
          That's the most a room holds ({GALLERY_MAX_PHOTOS}). Delete some to add more.
        </p>
      ) : (
        <FileDrop
          kind="gallery"
          multiple
          onFile={add}
          icon={<ImagePlus className="size-6" strokeWidth={2.75} />}
          label={uploading ? `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…` : 'Add photos'}
          hint={uploading ? 'You can keep adding while these upload.' : 'Pick as many as you like, or drop them here.'}
        />
      )}
      {skipped > 0 && (
        <p className="rounded-2xl border-2 border-cranberry bg-paper px-3 py-2 text-sm font-semibold text-cranberry">
          A room holds up to {GALLERY_MAX_PHOTOS} photos, so {skipped === 1 ? '1 photo was' : `${skipped} photos were`} left out.
        </p>
      )}
      {failures.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-2xl border-2 border-cranberry bg-paper px-3 py-2 text-sm font-semibold text-cranberry">
          {failures.map((failure, i) => (
            <li key={i}>{failure}</li>
          ))}
        </ul>
      )}
      <ErrorNote error={remove.error} />

      {photos.length > 0 && (
        <>
          <p className="text-sm font-semibold text-ink-soft">
            {photos.length} of {GALLERY_MAX_PHOTOS} photos
          </p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {photos.map((photo) => (
              <li key={photo.id} className="relative aspect-square overflow-hidden rounded-xl border-[2.5px] border-ink bg-paper">
                <img src={photo.url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label="Delete photo"
                  className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full border-2 border-ink bg-cream shadow-hard-sm"
                  onClick={() =>
                    ask({
                      title: 'Delete this photo?',
                      body: <img src={photo.url} alt="" className="max-h-64 w-full rounded-xl border-2 border-ink object-contain" />,
                      confirm: 'Delete',
                      variant: 'danger',
                      onConfirm: () => remove.mutate({ params: { id: photo.id } }),
                    })
                  }
                >
                  <X className="size-4" strokeWidth={3.5} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {confirmSheet}
    </Panel>
  );
}
