import { extendTailwindMerge } from 'tailwind-merge';

type ClassValue = string | false | null | undefined;

// Later classes win over earlier ones for the same property, so a caller's className can override a component's defaults.
const merge = extendTailwindMerge({
  extend: { theme: { shadow: ['hard', 'hard-sm', 'hard-lg'] } },
});

export const cn = (...parts: ClassValue[]): string => merge(parts.filter(Boolean).join(' '));
