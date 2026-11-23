import { useId, type ComponentProps, type ReactNode } from 'react';
import { errorMessage } from '../api/client.ts';
import { cn } from './cn.ts';

const control =
  'w-full rounded-2xl border-[3px] border-ink bg-paper px-4 text-lg font-semibold text-ink placeholder:font-medium placeholder:text-ink-soft/60';

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="pl-1 font-display text-lg leading-none">{label}</span>
      {children}
      {hint && <span className="pl-1 text-sm text-ink-soft">{hint}</span>}
    </label>
  );
}

/**
 * Field's look for a set of buttons (Segmented, say). A <label> would forward clicks on its text
 * to the first button inside, so this is a labelled group instead.
 */
export function ChoiceField({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={cn('flex flex-col gap-1.5', className)}>
      <span id={id} className="pl-1 font-display text-lg leading-none">
        {label}
      </span>
      {children}
      {hint && <span className="pl-1 text-sm text-ink-soft">{hint}</span>}
    </div>
  );
}

export function TextInput({ className, ...rest }: ComponentProps<'input'>) {
  return <input className={cn(control, 'h-13', className)} {...rest} />;
}

export function TextArea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cn(control, 'min-h-32 py-3 leading-snug', className)} {...rest} />;
}

export function Select({ className, ...rest }: ComponentProps<'select'>) {
  return <select className={cn(control, 'h-13 appearance-none pr-10', className)} {...rest} />;
}

export function ErrorNote({ error, className }: { error: unknown; className?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className={cn('rounded-2xl border-[2.5px] border-ink bg-cranberry px-4 py-2.5 font-semibold text-white', className)}>
      {errorMessage(error)}
    </p>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: ReactNode }[];
}) {
  return (
    <div className="flex rounded-full border-[3px] border-ink bg-oat p-1" role="radiogroup">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-3 font-display text-lg leading-none transition-colors',
            option.value === value ? 'border-[2.5px] border-ink bg-pumpkin shadow-hard-sm' : 'text-ink-soft',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
