import type { RoomSummary } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { LinkButton } from '../../ui/Button.tsx';
import { ErrorNote } from '../../ui/fields.tsx';
import { Panel, SectionTitle } from '../../ui/Panel.tsx';
import { motion } from 'motion/react';
import { KeyRound, Plus, Settings2 } from 'lucide-react';
import { aiQuery, PLAY_URL, roomsQuery } from './api.ts';
import { Loading } from './brand.tsx';
import { Interpolate, useI18n, useT } from '../../i18n/index.ts';
import { OpenButtons, RoomCounts, shortUrl } from './parts.tsx';

function RoomCard({ room, playUrl, index }: { room: RoomSummary; playUrl: string; index: number }) {
  const { t, locale } = useI18n();
  const madeOn = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' });
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotate: index % 2 === 0 ? -1.5 : 1.5 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20, delay: index * 0.05 }}
    >
      <Panel className="flex h-full flex-col gap-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-3xl">{room.name}</h2>
            <p className="text-sm text-ink-soft">{t.portal.rooms.madeOn(madeOn.format(room.createdAt))}</p>
          </div>
          <LinkButton to={`/admin/rooms/${room.id}`} variant="plain" size="sm">
            <Settings2 className="size-4" /> {t.portal.rooms.manage}
          </LinkButton>
        </div>
        <p className="font-semibold">
          <Interpolate
            text={t.portal.rooms.guestsJoin}
            values={{ url: <span className="font-bold">{shortUrl(playUrl)}</span>, room: <span className="font-bold">{room.name}</span> }}
          />
        </p>
        <RoomCounts room={room} />
        <div className="mt-auto pt-1">
          <OpenButtons room={room} size="sm" />
        </div>
      </Panel>
    </motion.div>
  );
}

/** Until the account has a key, its rooms have no AI; this says so where the host starts. */
function NoKeysBanner() {
  const t = useT();
  const ai = useQuery(aiQuery).data;
  if (!ai || ai.openai.set || ai.gemini.set) return null;
  return (
    <Panel className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-2xl">{t.portal.aiKeys.noKeysTitle}</h2>
        <p className="text-ink-soft">{t.portal.aiKeys.noKeysBody}</p>
      </div>
      <LinkButton to="/admin/ai" variant="gold">
        <KeyRound className="size-5" /> {t.portal.aiKeys.addKeys}
      </LinkButton>
    </Panel>
  );
}

export function RoomsPage() {
  const t = useT();
  const rooms = useQuery(roomsQuery);
  const playUrl = PLAY_URL;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle className="text-4xl">{t.portal.rooms.title}</SectionTitle>
        <LinkButton to="/admin/rooms/new" variant="go">
          <Plus className="size-5" /> {t.portal.rooms.newRoom}
        </LinkButton>
      </div>
      <NoKeysBanner />
      {rooms.isPending && <Loading label={t.portal.rooms.finding} />}
      {rooms.error && <ErrorNote error={rooms.error} />}
      {rooms.data?.length === 0 && (
        <Panel className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="text-6xl" aria-hidden>
            🦃
          </span>
          <h2 className="text-3xl">{t.portal.rooms.emptyTitle}</h2>
          <p className="max-w-sm text-lg text-ink-soft">{t.portal.rooms.emptyBody}</p>
          <LinkButton to="/admin/rooms/new" variant="go" size="lg">
            <Plus className="size-6" /> {t.portal.rooms.makeFirst}
          </LinkButton>
        </Panel>
      )}
      {rooms.data && rooms.data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {rooms.data.map((room, i) => (
            <RoomCard key={room.id} room={room} playUrl={playUrl} index={i} />
          ))}
        </div>
      )}
    </>
  );
}
