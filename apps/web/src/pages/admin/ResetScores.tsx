import { RotateCcw, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useApi, useShow } from '../../api/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { ErrorNote, TextInput } from '../../ui/fields.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

/** What the host types to wipe every score; long enough that nobody does it by accident. */
const CONFIRM_WORD = 'RESET';

/** Wipes scores: one game at a time with a confirmation, or every game at once after typing a word. */
export function ResetScores() {
  const show = useShow();
  const clearGame = useApi('clearResults');
  const clearAll = useApi('clearAllResults');
  const [confirmSheet, ask] = useConfirm();
  const [wipingAll, setWipingAll] = useState(false);
  const [typed, setTyped] = useState('');
  if (!show) return null;
  const scored = show.games.filter((game) => show.scoredGameIds.has(game.id));
  const closeWipe = () => {
    setWipingAll(false);
    setTyped('');
  };

  return (
    <Panel className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl">Reset scores</h2>
        <p className="text-ink-soft">Clearing a game's results removes its points and marks it not completed, so you can play it again.</p>
      </div>

      {scored.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 font-semibold text-ink-soft">No game has scores yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {scored.map((game) => (
            <li key={game.id} className="flex items-center gap-3 rounded-2xl border-[2.5px] border-ink bg-paper py-1.5 pr-1.5 pl-3">
              <span className="text-2xl" aria-hidden>
                {game.emoji}
              </span>
              <span className="min-w-0 flex-1 truncate font-display text-xl">{game.name}</span>
              <Button
                variant="plain"
                size="sm"
                disabled={clearGame.isPending}
                aria-label={`Reset scores for ${game.name}`}
                onClick={() =>
                  ask({
                    title: `Reset ${game.name}?`,
                    body: `Its results and points are removed from the leaderboard, and it is marked not completed.`,
                    confirm: 'Reset scores',
                    variant: 'danger',
                    onConfirm: () => clearGame.mutate({ params: { id: game.id } }),
                  })
                }
              >
                <RotateCcw className="size-4" strokeWidth={3} />
                Reset
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Button variant="danger" className="self-start" disabled={scored.length === 0} onClick={() => setWipingAll(true)}>
        <TriangleAlert className="size-5" strokeWidth={2.75} />
        Reset all scores
      </Button>
      <ErrorNote error={clearGame.error ?? clearAll.error} />
      {confirmSheet}

      <Sheet open={wipingAll} onClose={closeWipe} title="Reset all scores?">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (typed.trim().toUpperCase() !== CONFIRM_WORD) return;
            clearAll.mutate({}, { onSuccess: closeWipe });
          }}
        >
          <p className="text-lg font-semibold text-ink-soft">
            Every game's results and points are erased, and every game is marked not completed. The leaderboard starts over at zero. This can't be undone.
          </p>
          <label className="flex flex-col gap-1.5 font-semibold">
            Type {CONFIRM_WORD} to confirm
            <TextInput value={typed} onChange={(event) => setTyped(event.target.value)} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={CONFIRM_WORD} />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="plain" onClick={closeWipe}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={typed.trim().toUpperCase() !== CONFIRM_WORD || clearAll.isPending}>
              Reset everything
            </Button>
          </div>
        </form>
      </Sheet>
    </Panel>
  );
}
