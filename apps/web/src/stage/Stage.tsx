import type { Game, LivePhase, LiveState } from '@playgiving/shared';
import { AnimatePresence, motion } from 'motion/react';
import type { FC } from 'react';
import { useLive } from '../api/live.ts';
import { liveGame, useShow, type Show } from '../api/queries.ts';
import { useT } from '../i18n/index.ts';
import { cn } from '../ui/cn.ts';
import { Empty, Loading } from '../ui/misc.tsx';
import { LobbyView } from './views/Lobby.tsx';
import { OverviewView } from './views/Overview.tsx';
import { ReactionLayer } from './ReactionLayer.tsx';
import { SongPlayer } from './SongPlayer.tsx';
import { SuperCelebrationTakeover } from './SuperCelebrationTakeover.tsx';
import { useCelebrations } from './celebrate.ts';
import { PlayingView } from './views/Playing.tsx';
import { PodiumView } from './views/Podium.tsx';
import { TourView } from './views/Tour.tsx';
import { ActionView, PotatoView } from './views/Elimination.tsx';
import { ResultsView } from './views/Results.tsx';
import { TurnView } from './views/Turn.tsx';

export type StateOf<P extends LivePhase> = Extract<LiveState, { phase: P }>;

export type ViewProps<S extends LiveState = LiveState> = {
  state: S;
  show: Show;
  /** True on the TV: fills the viewport, sizes in vmin, and is the only screen that makes sound. */
  tv: boolean;
};

type GameState = Extract<LiveState, { gameId: unknown }>;
export type GameViewProps<S extends GameState = GameState> = ViewProps<S> & { game: Game };

function withGame<S extends GameState>(View: FC<GameViewProps<S>>): FC<ViewProps<S>> {
  return function GameView(props) {
    const t = useT();
    const game = liveGame(props.show, props.state);
    if (!game)
      return (
        <Empty emoji="🫥" title={t.stage.gameRemoved.title}>
          {t.stage.gameRemoved.hint}
        </Empty>
      );
    return <View {...props} game={game} />;
  };
}

type ViewEntry<S extends LiveState> = {
  /** Phases that share a key keep the same mounted view, so pausing never restarts the scene. */
  key: string;
  View: FC<ViewProps<S>>;
};

const Play = withGame(PlayingView);

const VIEWS: { [P in LivePhase]: ViewEntry<StateOf<P>> } = {
  lobby: { key: 'lobby', View: LobbyView },
  overview: { key: 'overview', View: withGame(OverviewView) },
  playing: { key: 'play', View: Play },
  paused: { key: 'play', View: Play },
  turn: { key: 'turn', View: withGame(TurnView) },
  potato: { key: 'potato', View: withGame(PotatoView) },
  action: { key: 'action', View: withGame(ActionView) },
  results: { key: 'results', View: withGame(ResultsView) },
  podium: { key: 'podium', View: PodiumView },
  tour: { key: 'tour', View: TourView },
};

/**
 * The host's lobby song, and nothing without one. It sits above the views so it plays on from the lobby into a game's
 * details without starting over, and rests while the game's explainer video plays.
 */
function LobbySong({ state, show }: ViewProps) {
  const song = show.settings.lobbyMusic;
  if (!song || (state.phase !== 'lobby' && state.phase !== 'overview')) return null;
  return <SongPlayer song={song} state={state.phase === 'overview' && state.video.playing ? 'paused' : 'playing'} />;
}

/** One tree for every screen, so the TV and the phones can never disagree about what a phase shows. */
export function Stage({ tv = false }: { tv?: boolean }) {
  const t = useT();
  const { state } = useLive();
  const show = useShow();
  useCelebrations(state ?? undefined, show, tv);
  if (!state || !show) return <Loading label={t.common.tuningIn} />;

  const { key, View } = VIEWS[state.phase] as ViewEntry<LiveState>;
  const viewKey = 'gameId' in state ? `${key}:${state.gameId}` : key;
  return (
    <div className={cn('relative', tv && 'h-dvh w-full overflow-hidden')}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={viewKey}
          className={cn(tv && 'absolute inset-0')}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <View state={state} show={show} tv={tv} />
        </motion.div>
      </AnimatePresence>
      {tv && <LobbySong state={state} show={show} tv />}
      {tv && <ReactionLayer state={state} show={show} />}
      {tv && <SuperCelebrationTakeover show={show} />}
    </div>
  );
}
