import type { CSSProperties } from 'react';
import { cn } from './cn.ts';
import type { ThemeLook } from './looks.ts';

/** Scripts whose letters join or stack (Arabic, Devanagari): they wobble a word at a time, since lone letters would lose their shapes. */
const JOINED = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0900-\u097F]/;
/** Scripts written without spaces (Chinese, Japanese): their words may break between any two characters. */
const UNSPACED = /[\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF]/;
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
/** Right to left when the first letter is Hebrew or Arabic script, whatever the page's own direction. */
const direction = (text: string): 'rtl' | 'ltr' => (/^[^\p{L}]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u.test(text) ? 'rtl' : 'ltr');

/**
 * The title in wobbling letters, with the look's mascot. Font size comes from the caller's className. The title is the
 * host's own words in any script, so it takes its direction from its own text, not the page's.
 */
export function WordmarkLook({ look, mascot = true, className }: { look: ThemeLook; mascot?: boolean; className?: string }) {
  const { letters, title: text } = look;
  let letterIndex = 0;
  const wobble = (piece: string) => {
    const i = letterIndex++;
    const tilt = i % 2 === 0 ? -5 : 5;
    return (
      <span
        key={i}
        className="inline-block animate-wobble"
        style={
          {
            color: letters[i % letters.length],
            animationDelay: `${(i % 7) * -0.37}s`,
            '--wobble-from': `${tilt}deg`,
            '--wobble-to': `${-tilt}deg`,
          } as CSSProperties
        }
      >
        {piece}
      </span>
    );
  };
  return (
    <h1 dir={direction(text)} className={cn('flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-0 ink-outline', className)} aria-label={text}>
      {mascot && (
        <img
          src={look.logo}
          alt=""
          draggable={false}
          className="h-[1.5em] w-[1.5em] animate-float object-contain drop-shadow-[0_0.06em_0_#2a1438] select-none"
        />
      )}
      {text.split(' ').map((word, w) => (
        <span key={w} dir={direction(word)} className={cn('inline-flex', UNSPACED.test(word) ? 'flex-wrap justify-center' : 'whitespace-nowrap')} aria-hidden>
          {JOINED.test(word) ? wobble(word) : [...graphemes.segment(word)].map(({ segment }) => wobble(segment))}
        </span>
      ))}
    </h1>
  );
}
