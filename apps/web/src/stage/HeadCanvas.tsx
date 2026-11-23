import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { bakeHead, type BakedHead } from './heads.ts';

/**
 * A player's head as the game scenes draw it (cut-out bust or round badge), animated on a canvas.
 * The heads module has no Pixi in it, so phones never download the scene renderer for this.
 * Reports whether the head is a cut-out, so the caller can size it to sit on a body.
 */
export function HeadCanvas({
  url,
  name,
  color,
  className,
  style,
  onBaked,
}: {
  url: string | null;
  name: string;
  color: string;
  className?: string;
  style?: CSSProperties;
  onBaked?: (head: BakedHead) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [head, setHead] = useState<BakedHead | null>(null);
  const onBakedRef = useRef(onBaked);
  onBakedRef.current = onBaked;

  useEffect(() => {
    let cancelled = false;
    void bakeHead(url, name, color).then((baked) => {
      if (cancelled) return;
      setHead(baked);
      onBakedRef.current?.(baked);
    });
    return () => {
      cancelled = true;
    };
  }, [url, name, color]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !head) return;
    const g = canvas.getContext('2d')!;
    const { strip, size, frameMs } = head;
    canvas.width = canvas.height = size;
    let index = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const draw = () => {
      g.clearRect(0, 0, size, size);
      g.drawImage(strip, index * size, 0, size, size, 0, 0, size, size);
      if (frameMs.length < 2) return;
      const time = frameMs[index] || 100;
      index = (index + 1) % frameMs.length;
      timer = setTimeout(draw, time);
    };
    draw();
    return () => clearTimeout(timer);
  }, [head]);

  return <canvas ref={canvasRef} className={className} style={{ ...style, visibility: head ? 'visible' : 'hidden' }} aria-hidden />;
}
