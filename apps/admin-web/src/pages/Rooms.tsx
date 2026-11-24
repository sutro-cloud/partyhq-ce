import type { RoomSummary } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { LinkButton } from '@web/ui/Button.tsx';
import { ErrorNote } from '@web/ui/fields.tsx';
import { Panel, SectionTitle } from '@web/ui/Panel.tsx';
import { motion } from 'motion/react';
import { Plus, Settings2 } from 'lucide-react';
import { roomsQuery, useMe } from '../api.ts';
import { Loading } from '../brand.tsx';
import { OpenButtons, RoomCounts, shortUrl } from './parts.tsx';

const madeOn = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function RoomCard({ room, playUrl, index }: { room: RoomSummary; playUrl: string; index: number }) {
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
            <p className="text-sm text-ink-soft">Made {madeOn.format(room.createdAt)}</p>
          </div>
          <LinkButton to={`/rooms/${room.id}`} variant="plain" size="sm">
            <Settings2 className="size-4" /> Manage
          </LinkButton>
        </div>
        <p className="font-semibold">
          Guests join at <span className="font-bold">{shortUrl(playUrl)}</span> with room <span className="font-bold">{room.name}</span>
        </p>
        <RoomCounts room={room} />
        <div className="mt-auto pt-1">
          <OpenButtons room={room} size="sm" />
        </div>
      </Panel>
    </motion.div>
  );
}

export function RoomsPage() {
  const rooms = useQuery(roomsQuery);
  const playUrl = useMe().data?.playUrl ?? '';
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle className="text-4xl">Your rooms</SectionTitle>
        <LinkButton to="/rooms/new" variant="go">
          <Plus className="size-5" /> New room
        </LinkButton>
      </div>
      {rooms.isPending && <Loading label="Finding your rooms…" />}
      {rooms.error && <ErrorNote error={rooms.error} />}
      {rooms.data?.length === 0 && (
        <Panel className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="text-6xl" aria-hidden>
            🦃
          </span>
          <h2 className="text-3xl">No rooms yet</h2>
          <p className="max-w-sm text-lg text-ink-soft">A room is one party: its players, teams, games, and scores. Make one, then send everyone its name.</p>
          <LinkButton to="/rooms/new" variant="go" size="lg">
            <Plus className="size-6" /> Make your first room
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
