import { useLayoutEffect, useState, type Ref } from 'react';

/**
 * The inside (padding excluded) of an element in vmin, the TV's unit, measured as laid out and again
 * whenever it resizes. Measure a box whose size comes from the layout, never from what is sized by
 * the answer, or the two would chase each other.
 */
export function useBoxVmin<T extends HTMLElement>(): [Ref<T>, { w: number; h: number }] {
  const [element, setElement] = useState<T | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!element) return;
    const measure = () => {
      const vmin = Math.min(window.innerWidth, window.innerHeight) / 100;
      const style = getComputedStyle(element);
      const w = (element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / vmin;
      const h = (element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / vmin;
      setSize((old) => (Math.abs(old.w - w) < 0.1 && Math.abs(old.h - h) < 0.1 ? old : { w, h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, size];
}
