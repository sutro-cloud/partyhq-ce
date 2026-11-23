import type { ComponentProps } from 'react';
import { cn } from './cn.ts';

export function Panel({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cn('rounded-[1.75rem] border-[3px] border-ink bg-cream p-4 shadow-hard', className)} {...rest} />;
}

export function Chip({ className, ...rest }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3 py-1 text-sm font-semibold leading-tight',
        className,
      )}
      {...rest}
    />
  );
}

export function SectionTitle({ className, ...rest }: ComponentProps<'h2'>) {
  return <h2 className={cn('ink-outline text-2xl text-cream', className)} {...rest} />;
}
