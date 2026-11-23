import { UPLOAD_KINDS, isAcceptedUpload, type UploadKind } from '@playgiving/shared';
import { Upload } from 'lucide-react';
import { useState, type ReactNode } from 'react';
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
  className,
}: {
  kind: UploadKind;
  onFile: (file: File) => void;
  label: string;
  hint?: string;
  icon?: ReactNode;
  busy?: boolean;
  capture?: 'user' | 'environment';
  className?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { mimes, maxBytes } = UPLOAD_KINDS[kind];

  const take = (file: File | undefined) => {
    if (!file) return;
    if (file.type && !isAcceptedUpload(kind, file.type)) return setProblem(`That file type (${file.type}) isn't supported here.`);
    if (file.size > maxBytes) return setProblem(`That file is over ${Math.round(maxBytes / MB)} MB.`);
    setProblem(null);
    onFile(file);
  };

  return (
    <label
      className={cn(
        'relative flex min-h-20 cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border-[3px] border-dashed border-ink px-4 py-3 transition-colors',
        'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-grape',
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
        take(e.dataTransfer.files[0]);
      }}
    >
      <input
        type="file"
        className="sr-only"
        accept={mimes.join(',')}
        capture={capture}
        disabled={busy}
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-[2.5px] border-ink bg-sky">
        {icon ?? <Upload className="size-6" strokeWidth={2.75} />}
      </span>
      <span className="min-w-0">
        <span className="block font-display text-lg leading-tight">{busy ? 'Uploading…' : label}</span>
        <span className={cn('block text-sm', problem ? 'font-semibold text-cranberry' : 'text-ink-soft')}>{problem ?? hint}</span>
      </span>
      {busy && <span className="absolute inset-0 animate-shimmer shimmer" />}
    </label>
  );
}
