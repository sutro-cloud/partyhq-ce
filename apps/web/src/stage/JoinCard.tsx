import { ROOM_PARAM, wifiQrText, type Settings } from '@playgiving/shared';
import type { ReactNode } from 'react';
import { useRoom } from '../api/queries.ts';
import { cn } from '../ui/cn.ts';
import { QrCode } from '../ui/QrCode.tsx';

/** The address guests open to join: this screen's own, unless it is a development machine nobody else can reach. */
export function joinAddress(): string | null {
  const { hostname, host } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1' ? null : host;
}

const DETAILS = 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-[0.5em] gap-y-[0.2em]';
/** Each label over its value, for a column too narrow to hold both on one line. */
const DETAILS_STACKED = 'flex flex-col [&>dd]:mb-[0.2em] [&>dt]:text-[0.75em]';

type JoinSettings = Pick<Settings, 'wifiName' | 'wifiPassword' | 'joinMessage'>;

/** Straight to login, with the room's name already typed in for whoever has not logged in on that phone before. */
const joinUrl = (address: string, room: string | undefined) =>
  `${window.location.protocol}//${address}/login${room ? `?${new URLSearchParams({ [ROOM_PARAM]: room })}` : ''}`;

/**
 * How a guest gets in, as numbered steps in the order they need them: the party's Wi-Fi, then the game. Each step has
 * its own colour and QR code, so nobody scans the game's before they are online. Every length is in em, so
 * `className` sizes it with a font size; the default reads the same on any TV. Long values wrap rather than being cut off.
 */
export function JoinCard({
  address,
  settings,
  stackInPortrait = false,
  labelsAbove = false,
  className,
}: {
  address: string | null;
  settings: JoinSettings;
  /** On a portrait screen, step 2 goes under step 1 instead of beside it, so both can be bigger. */
  stackInPortrait?: boolean;
  labelsAbove?: boolean;
  className?: string;
}) {
  const { wifiName, wifiPassword, joinMessage } = settings;
  const room = useRoom().data?.name;
  if (!wifiName && !address) return null;
  const both = Boolean(wifiName && address);
  const details = labelsAbove ? DETAILS_STACKED : DETAILS;
  return (
    <div className={cn('flex min-w-0 items-center gap-[0.45em] font-display text-[min(2.3vmin,1.55vw)] leading-tight', stackInPortrait && 'portrait:flex-col', className)}>
      {wifiName && (
        <JoinStep
          step={both ? 1 : null}
          title="Join the Wi-Fi"
          tone="bg-sky"
          // In a narrow column the game step, with the message to wrap, gives up its width first.
          className={labelsAbove ? 'shrink-0' : undefined}
          qr={wifiQrText(wifiName, wifiPassword)} qrLabel={`Scan to join the Wi-Fi ${wifiName}`}>
          <dl className={details}>
            <Detail label="📶 Name" value={wifiName} />
            {wifiPassword && <Detail label="🔑 Password" value={wifiPassword} />}
          </dl>
        </JoinStep>
      )}
      {both && (
        <span className={cn('shrink-0 text-[2.4em] leading-none text-cream ink-outline', stackInPortrait && 'portrait:rotate-90')} aria-hidden>
          ➜
        </span>
      )}
      {address && (
        <JoinStep step={both ? 2 : null} title={both ? 'Then open the game' : 'Join the game'} tone="bg-pumpkin" qr={joinUrl(address, room)} qrLabel={`Scan to open ${address}`}>
          <dl className={details}>
            <Detail label="📱 Open" value={address} />
            {room && <Detail label="🚪 Room" value={room} />}
          </dl>
          {joinMessage && <p className="font-sans text-[0.8em] font-semibold text-ink-soft [overflow-wrap:anywhere]">{joinMessage}</p>}
        </JoinStep>
      )}
    </div>
  );
}

/** A label beside its value; a value too long for the line wraps rather than being cut off. */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="whitespace-nowrap text-ink-soft">{label}</dt>
      <dd className="font-sans font-bold [overflow-wrap:anywhere]">{value}</dd>
    </>
  );
}

function JoinStep({
  step,
  title,
  tone,
  qr,
  qrLabel,
  className,
  children,
}: {
  step: number | null;
  title: string;
  tone: string;
  qr: string;
  qrLabel: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-[0.8em] border-[0.14em] border-ink bg-paper shadow-[0_0.22em_0_0_var(--color-ink)]', className)}>
      <h3 className={cn('flex items-center gap-[0.4em] border-b-[0.14em] border-ink px-[0.45em] py-[0.25em] whitespace-nowrap text-ink', tone)}>
        {step !== null && (
          <span className="flex size-[1.45em] shrink-0 items-center justify-center rounded-full border-[0.12em] border-ink bg-paper leading-none">{step}</span>
        )}
        {title}
      </h3>
      <div className="flex min-w-0 items-center gap-[0.6em] p-[0.4em] pr-[0.8em]">
        <QrCode text={qr} label={qrLabel} className="size-[5.2em] shrink-0 rounded-[0.3em]" />
        <div className="flex max-w-[23em] min-w-0 flex-col gap-[0.3em]">{children}</div>
      </div>
    </section>
  );
}
