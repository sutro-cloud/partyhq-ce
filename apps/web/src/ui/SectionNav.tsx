import { useEffect, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { Select } from './fields.tsx';
import { cn } from './cn.ts';

/** One stop on a long page: the `id` of the section's element, and its name in the menu. */
export type NavSection = { id: string; title: string };
/** Sections scroll to just below the sticky bar. */
export const SECTION_SCROLL = 'scroll-mt-24';

/**
 * The section at the top of the screen: of those whose start has scrolled up past the bar, the one nearest it.
 * Nearest, not last in the list, so sections side by side in a grid still read right.
 */
function useCurrentSection(sections: readonly NavSection[]): string | undefined {
  const ids = sections.map((section) => section.id).join(' ');
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    const list = ids.split(' ');
    const update = () => {
      let best: { id: string; top: number } | undefined;
      for (const id of list) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top < 140 && (!best || top > best.top)) best = { id, top };
      }
      setCurrent(best?.id ?? list[0]);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [ids]);
  return current;
}

/**
 * A bar that stays at the top of a long page to jump between its sections: a menu on a phone, and a row of section
 * chips on a wider screen. Each section's element carries the matching `id` and `SECTION_SCROLL`.
 */
export function SectionNav({ sections }: { sections: readonly NavSection[] }) {
  const t = useT();
  const current = useCurrentSection(sections);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <nav aria-label={t.common.jumpTo} className="sticky top-2 z-30">
      <label className="block sm:hidden">
        <span className="sr-only">{t.common.jumpTo}</span>
        <Select value={current} onChange={(e) => go(e.target.value)} className="shadow-hard-sm">
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.title}
            </option>
          ))}
        </Select>
      </label>
      <ul className="hidden flex-wrap gap-1.5 rounded-[1.75rem] border-[3px] border-ink bg-cream p-1.5 shadow-hard-sm sm:flex">
        {sections.map((section) => (
          <li key={section.id}>
            <button
              type="button"
              aria-current={current === section.id ? 'true' : undefined}
              onClick={() => go(section.id)}
              className={cn(
                'min-h-10 rounded-full px-3.5 font-display text-base leading-none',
                current === section.id ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-oat',
              )}
            >
              {section.title}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
