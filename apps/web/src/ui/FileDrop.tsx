import { UPLOAD_KINDS, isAcceptedUpload, type UploadKind } from '@playgiving/shared';
import { Upload } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useT } from '../i18n/index.ts';
import { cn } from './cn.ts';

const MB = 1024 * 1024;

export function FileDrop({
  kind,
  onFile,
  label,
  hint,
  icon,
  busy = false,
  capture,
  multiple = false,
  className,
}: {
  kind: UploadKind;
  /** Called once per accepted file; with `multiple`, once for each file picked or dropped. */
  onFile: (file: File) => void;
  label: string;
  hint?: string;
  icon?: ReactNode;
  busy?: boolean;
  capture?: 'user' | 'environment';
  multiple?: boolean;
  className?: string;
}) {
  const t = useT();
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { mimes, maxBytes } = UPLOAD_KINDS[kind];

  const problemWith = (file: File) =>
    file.type && !isAcceptedUpload(kind, file.type)
      ? t.ui.fileTypeUnsupported(file.type)
      : file.size > maxBytes
        ? t.ui.fileTooBig(Math.round(maxBytes / MB))
        : null;

  const take = (list: FileList | null | undefined) => {
    const files = [...(list ?? [])].slice(0, multiple ? undefined : 1);
    const refused = files.filter(problemWith);
    setProblem(
      refused.length === 0 ? null : files.length === 1 ? problemWith(refused[0]!) : t.ui.filesSkipped(refused.length, files.length, problemWith(refused[0]!)!),
    );
    files.filter((file) => !problemWith(file)).forEach(onFile);
  };

  return (
    <label
      className={cn(
        'relative flex min-h-20 cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border-[3px] border-dashed border-ink px-4 py-3 transition-colors',
        'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink has-[:focus-visible]:ring-7 has-[:focus-visible]:ring-white',
        dragging ? 'bg-gold' : 'bg-paper',
        busy && 'pointer-events-none',
        className,
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        take(e.dataTransfer.files);
      }}
    >
      <input
        type="file"
        className="sr-only"
        accept={mimes.join(',')}
        capture={capture}
        multiple={multiple}
        disabled={busy}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = '';
        }}
      />
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-[2.5px] border-ink bg-sky">
        {icon ?? <Upload className="size-6" strokeWidth={2.75} />}
      </span>
      <span className="min-w-0">
        <span className="block font-display text-lg leading-tight">{busy ? t.ui.uploading : label}</span>
        <span className={cn('block text-sm', problem ? 'font-semibold text-cranberry' : 'text-ink-soft')}>{problem ?? hint}</span>
      </span>
      {busy && <span className="absolute inset-0 animate-shimmer shimmer" />}
    </label>
  );
}
