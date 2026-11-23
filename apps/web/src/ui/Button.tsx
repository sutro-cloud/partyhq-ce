import { motion, type HTMLMotionProps } from 'motion/react';
import { Link, type LinkProps } from 'react-router';
import { cn } from './cn.ts';

const VARIANTS = {
  primary: 'bg-pumpkin text-ink',
  go: 'bg-leaf text-ink',
  gold: 'bg-gold text-ink',
  danger: 'bg-cranberry text-white',
  plain: 'bg-paper text-ink',
  sky: 'bg-sky text-ink',
  grape: 'bg-grape text-white',
} as const;

const SIZES = {
  sm: 'min-h-12 px-4 text-base gap-1.5 border-[2.5px] [--drop:4px]',
  md: 'min-h-13 px-5 text-lg gap-2 border-[3px] [--drop:5px]',
  lg: 'min-h-16 px-7 text-2xl gap-2.5 border-[3px] [--drop:6px]',
  xl: 'min-h-[11vmin] px-[5vmin] text-[5vmin] gap-[1.5vmin] border-[0.5vmin] [--drop:1vmin]',
  icon: 'size-12 border-[2.5px] [--drop:3px]',
} as const;

type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; block?: boolean };

function buttonClass({ variant = 'primary', size = 'md', block }: Look, className?: string): string {
  return cn(
    'inline-flex shrink-0 select-none items-center justify-center rounded-full border-ink font-display leading-none',
    'shadow-[0_var(--drop)_0_0_var(--color-ink)] transition-[box-shadow,translate,filter] duration-75',
    'active:translate-y-[calc(var(--drop)-1px)] active:shadow-[0_1px_0_0_var(--color-ink)] hover:brightness-105',
    'disabled:pointer-events-none disabled:opacity-50 disabled:saturate-50',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
    className,
  );
}

export function Button({ variant, size, block, className, type = 'button', ...rest }: Look & HTMLMotionProps<'button'>) {
  return (
    <motion.button
      type={type}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 700, damping: 18 }}
      className={buttonClass({ variant, size, block }, className)}
      {...rest}
    />
  );
}

export function LinkButton({ variant, size, block, className, ...rest }: Look & LinkProps) {
  return <Link className={buttonClass({ variant, size, block }, className)} {...rest} />;
}
