import { ROLLS_PER_TURN, type Action, type GameState, type Held } from '@kniffel/engine';
import type { ReactNode } from 'react';
import {
  canHold,
  mainButton,
  openEntries,
  tapDie,
  tapField,
  type Selection,
} from '../session/interaction.ts';
import type { Fresh } from '../session/use-turns.ts';
import { Block } from './Block.tsx';
import { Die } from './Die.tsx';

interface KniffelTableProps {
  readonly names: readonly string[];
  readonly state: GameState;
  /** Der eigene Platz: Im lokalen Spiel immer 0, online der Sitz am Tisch. */
  readonly me: number;
  readonly selection: Selection;
  readonly setSelection: (selection: Selection) => void;
  /** Welche Würfel gerade rollen; null, wenn nichts rollt. */
  readonly rolling: Held | null;
  /** Welche Würfel als gehalten gezeigt werden (eigene Auswahl oder die der anderen). */
  readonly held: readonly boolean[];
  readonly status: string;
  readonly fresh: Fresh | null;
  readonly rollMs: number;
  readonly onCommit: (action: Action) => void;
  /** Plätze von Menschen, die gerade nicht verbunden sind (nur online). */
  readonly offline?: ReadonlySet<number>;
  /** Statt der Würfel und des Knopfes: das Partieende. */
  readonly end: ReactNode;
}

/** Block, Meldungen, Würfel und der eine Knopf; lokal und online dasselbe Bild. */
export function KniffelTable({
  names,
  state,
  me,
  selection,
  setSelection,
  rolling,
  held,
  status,
  fresh,
  rollMs,
  onCommit,
  offline,
  end,
}: KniffelTableProps) {
  const busy = rolling !== null;
  const myTurn = state.phase.kind !== 'gameOver' && state.current === me;
  const button = mainButton(state, selection, busy, me);
  const hint = !myTurn
    ? ''
    : state.dice === null
      ? 'Du bist dran.'
      : state.rolls < ROLLS_PER_TURN
        ? 'Würfel antippen zum Halten oder ein Feld wählen.'
        : 'Wähle ein Feld.';
  return (
    <>
      <Block
        names={names}
        state={state}
        me={me}
        offline={offline}
        preview={openEntries(state, busy, me)}
        selected={selection.field}
        fresh={fresh}
        onTap={(category) => {
          const tapped = tapField(state, selection, category, me);
          setSelection(tapped.selection);
          if (tapped.action) onCommit(tapped.action);
        }}
      />
      {end ?? (
        <>
          <div className="messages" aria-live="polite">
            <p className="status">{status}</p>
            <p className="hint">{hint}</p>
          </div>
          <div className="tray">
            <div
              className="roll-dots"
              aria-label={`${String(ROLLS_PER_TURN - state.rolls)} Würfe übrig`}
            >
              {Array.from({ length: ROLLS_PER_TURN }, (_, i) => (
                <span key={i} className={i < ROLLS_PER_TURN - state.rolls ? 'left' : ''} />
              ))}
            </div>
            <div className="dice">
              {held.map((isHeld, i) => (
                <Die
                  key={i}
                  // Nach dem Eintragen ist `dice` leer: Dann liegen die Würfel abgeblendet da.
                  value={state.dice?.[i] ?? null}
                  held={isHeld && state.dice !== null}
                  rolling={rolling?.[i] === true}
                  rollMs={rollMs}
                  disabled={!canHold(state, busy, me)}
                  onTap={() => {
                    setSelection(tapDie(state, selection, i, me));
                  }}
                />
              ))}
            </div>
          </div>
          <div className="main-button-area">
            {state.phase.kind === 'gameOver' ? null : (
              <button
                type="button"
                className="main-button primary"
                disabled={button.action === null}
                onClick={() => {
                  if (button.action) onCommit(button.action);
                }}
              >
                {!myTurn
                  ? `${names[state.current] ?? ''} ist dran`
                  : button.kind === 'roll'
                    ? `Würfeln (${String(button.left)})`
                    : button.kind === 'score'
                      ? 'Eintragen'
                      : 'Streichen'}
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
