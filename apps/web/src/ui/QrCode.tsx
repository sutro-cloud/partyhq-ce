import { useMemo } from 'react';
import { encode } from 'uqr';
import { cn } from './cn.ts';

/** A QR code as crisp SVG, dark on white with the quiet border scanners need, at whatever size its box is. */
export function QrCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const qr = encode(text, { ecc: 'M', border: 2 });
    const cells = qr.data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : [])));
    return { size: qr.size, path: cells.join('') };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={cn('block bg-white', className)}>
      <path d={path} fill="#000" />
    </svg>
  );
}
