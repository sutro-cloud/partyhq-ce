import { RotateCcw, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useApi, useShow } from '../../api/queries.ts';
import { useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { useConfirm } from '../../ui/Confirm.tsx';
import { ErrorNote, TextInput } from '../../ui/fields.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

/** What the host types to wipe every score; long enough that nobody does it by accident. */
const CONFIRM_WORD = 'RESET';

/** Wipes scores: one game at a time with a confirmation, or every game at once after typing a word. */
export function ResetScores() {
  const t = useT();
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
        <h2 className="text-2xl">{t.settings.resetTitle}</h2>
        <p className="text-ink-soft">{t.settings.resetBlurb}</p>
      </div>

      {scored.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 font-semibold text-ink-soft">{t.settings.resetNone}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {scored.map((game) => (
            <li key={game.id} className="flex items-center gap-3 rounded-2xl border-[2.5px] border-ink bg-paper py-1.5 pe-1.5 ps-3">
              <span className="text-2xl" aria-hidden>
                {game.emoji}
              </span>
              <span className="min-w-0 flex-1 truncate font-display text-xl">{game.name}</span>
              <Button
                variant="plain"
                size="sm"
                disabled={clearGame.isPending}
                aria-label={t.settings.resetGameLabel(game.name)}
                onClick={() =>
                  ask({
                    title: t.settings.resetGameTitle(game.name),
                    body: t.settings.resetGameBody,
                    confirm: t.settings.resetScores,
                    variant: 'danger',
                    onConfirm: () => clearGame.mutate({ params: { id: game.id } }),
                  })
                }
              >
                <RotateCcw className="size-4" strokeWidth={3} />
                {t.settings.reset}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Button variant="danger" className="self-start" disabled={scored.length === 0} onClick={() => setWipingAll(true)}>
        <TriangleAlert className="size-5" strokeWidth={2.75} />
        {t.settings.resetAll}
      </Button>
      <ErrorNote error={clearGame.error ?? clearAll.error} />
      {confirmSheet}

      <Sheet open={wipingAll} onClose={closeWipe} title={t.settings.resetAllTitle}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (typed.trim().toUpperCase() !== CONFIRM_WORD) return;
            clearAll.mutate({}, { onSuccess: closeWipe });
          }}
        >
          <p className="text-lg font-semibold text-ink-soft">{t.settings.resetAllBody}</p>
          <label className="flex flex-col gap-1.5 font-semibold">
            {t.settings.typeToConfirm(CONFIRM_WORD)}
            <TextInput
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={CONFIRM_WORD}
            />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="plain" onClick={closeWipe}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="danger" disabled={typed.trim().toUpperCase() !== CONFIRM_WORD || clearAll.isPending}>
              {t.settings.resetEverything}
            </Button>
          </div>
        </form>
      </Sheet>
    </Panel>
  );
}
