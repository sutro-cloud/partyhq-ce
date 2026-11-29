import type { TranslationStatus } from '@playgiving/shared';
import { LoaderCircle } from 'lucide-react';
import { useI18n } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { cn } from '../../ui/cn.ts';

/**
 * Where the AI translations of the host's text stand: a bar filling up while they are made, then whether all are done,
 * some wait, or they stopped on an error (with a way to try again).
 */
export function TranslationProgress({ status, onRetry, retrying }: { status: TranslationStatus; onRetry?: () => void; retrying?: boolean }) {
  const { t, locale } = useI18n();
  const done = status.total - status.pending;
  const number = new Intl.NumberFormat(locale);
  const text = !status.available
    ? t.settings.translationUnavailable
    : status.running
      ? t.settings.translating(status.pending)
      : status.error
        ? t.settings.translationFailed(status.error)
        : status.pending > 0
          ? t.settings.translationsWaiting(status.pending)
          : t.settings.translationsReady;
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-2xl border-2 px-3 py-2 text-sm font-semibold',
        status.error && !status.running ? 'border-cranberry/60 bg-paper text-cranberry' : 'border-ink/30 bg-paper text-ink-soft',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {status.running && <LoaderCircle className="size-4 shrink-0 animate-spin" strokeWidth={3} aria-hidden />}
        <span className="min-w-0 flex-1">{text}</span>
        {status.available && status.total > 0 && (
          <span className="shrink-0 font-display tabular-nums" dir="ltr">
            {number.format(done)} / {number.format(status.total)}
          </span>
        )}
        {onRetry && status.available && !status.running && (status.pending > 0 || status.error) && (
          <Button variant="plain" size="sm" disabled={retrying} onClick={onRetry}>
            {t.settings.translateNow}
          </Button>
        )}
      </div>
      {status.available && status.total > 0 && status.pending > 0 && (
        <div
          className="h-2.5 overflow-hidden rounded-full border-2 border-ink/40 bg-oat"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={status.total}
          aria-valuenow={done}
        >
          <div
            className={cn('h-full rounded-full transition-[width] duration-500', status.running ? 'bg-sky' : 'bg-ink/30')}
            style={{ width: `${(done / status.total) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
