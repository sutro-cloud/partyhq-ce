import { wifiQrText } from '@playgiving/shared';
import { Fragment } from 'react';
import { cn } from '../ui/cn.ts';
import { QrCode } from '../ui/QrCode.tsx';

/** The address guests open to join: this screen's own, unless it is a development machine nobody else can reach. */
export function joinAddress(): string | null {
  const { hostname, host } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1' ? null : host;
}

/**
 * How a guest gets in, in the order they need it: the party's Wi-Fi (a phone camera joins from the QR code; the name
 * and password are there to type), then the address to open. Every length is in em, so `className` sizes it with a
 * font size; the default reads the same on any TV. A value too long for one line wraps rather than being cut off.
 */
export function JoinCard({ address, wifiName, wifiPassword, className }: { address: string | null; wifiName: string; wifiPassword: string; className?: string }) {
  const rows = [
    wifiName && { icon: '📶', label: 'Wi-Fi', value: wifiName },
    wifiName && wifiPassword && { icon: '🔑', label: 'Password', value: wifiPassword },
    address && { icon: '📱', label: wifiName ? 'Then open' : 'Join at', value: address },
  ].filter((row) => !!row);
  if (rows.length === 0) return null;
  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-[0.7em] rounded-[0.8em] border-[0.14em] border-ink bg-paper p-[0.4em] pr-[1em] font-display text-[min(2.3vmin,1.55vw)] leading-tight shadow-[0_0.22em_0_0_var(--color-ink)]',
        className,
      )}
    >
      {wifiName && <QrCode text={wifiQrText(wifiName, wifiPassword)} label={`Scan to join the Wi-Fi ${wifiName}`} className="size-[5.2em] shrink-0 rounded-[0.3em]" />}
      <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-[0.6em] gap-y-[0.25em]">
        {rows.map((row) => (
          <Fragment key={row.label}>
            <dt className="whitespace-nowrap text-ink-soft">
              <span aria-hidden>{row.icon}</span> {row.label}
            </dt>
            <dd className="max-w-[24em] font-sans font-bold [overflow-wrap:anywhere]">{row.value}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}
