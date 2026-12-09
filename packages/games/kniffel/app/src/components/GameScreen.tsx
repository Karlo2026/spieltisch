import type { Rng } from '@spieltisch/core';
import { CATEGORIES, ROLLS_PER_TURN } from '@kniffel/engine';
import type { ChooseAction } from '../session/bot-client.ts';
import { canHold, mainButton, openEntries, tapDie, tapField } from '../session/interaction.ts';
import { HUMAN, type Match } from '../session/match.ts';
import type { PlayerRating } from '../session/rating.ts';
import { signed } from '../session/texts.ts';
import type { Tempo } from '../session/tempo.ts';
import { useTurns } from '../session/use-turns.ts';
import { Block } from './Block.tsx';
import { Die } from './Die.tsx';
import { GameEnd } from './GameEnd.tsx';

interface GameScreenProps {
  readonly match: Match;
  readonly rng: Rng;
  readonly tempo: Tempo;
  readonly rating: PlayerRating;
  /** Gegner der nächsten Partie; nur im dynamischen Modus gesetzt. */
  readonly nextOpponent: number | null;
  readonly paused: boolean;
  readonly choose: ChooseAction;
  readonly onChange: (match: Match) => void;
  readonly onMenu: () => void;
  readonly onNext: () => void;
}

function round(match: Match): number {
  const sheet = match.state.sheets[match.state.current];
  const filled = CATEGORIES.filter((c) => sheet?.scores[c] !== null).length;
  return Math.min(CATEGORIES.length, filled + 1);
}

export function GameScreen({
  match,
  rating,
  nextOpponent,
  onMenu,
  onNext,
  ...options
}: GameScreenProps) {
  const { selection, setSelection, rolling, botHeld, status, fresh, commit } = useTurns({
    match,
    ...options,
  });
  const { state } = match;
  const busy = rolling !== null;
  const myTurn = state.phase.kind !== 'gameOver' && state.current === HUMAN;
  const button = mainButton(state, selection, busy);
  const held = myTurn ? selection.held : botHeld;

  const hint = !myTurn
    ? ''
    : state.dice === null
      ? 'Du bist dran.'
      : state.rolls < ROLLS_PER_TURN
        ? 'Würfel antippen zum Halten oder ein Feld wählen.'
        : 'Wähle ein Feld.';

  return (
    <div className="screen game">
      <header className="header">
        <h1>Kniffel</h1>
        <span className="round">
          Runde {round(match)}/{CATEGORIES.length}
        </span>
        <span className="strength">Stärke {Math.round(rating.rating)}</span>
        <button type="button" className="text-button" onClick={onMenu}>
          Menü
        </button>
      </header>
      <Block
        names={match.names}
        state={state}
        preview={openEntries(state, busy)}
        selected={selection.field}
        fresh={fresh}
        onTap={(category) => {
          const tapped = tapField(state, selection, category);
          setSelection(tapped.selection);
          if (tapped.action) commit(tapped.action);
        }}
      />
      {match.result !== null && !busy ? (
        <GameEnd
          match={match}
          note={`Deine Stärke ${String(Math.round(rating.rating))} (${signed(Math.round(match.ratingChange ?? 0))})${nextOpponent === null ? '' : ` · nächste Gegner: ${String(Math.round(nextOpponent))}`}`}
          onNext={onNext}
        />
      ) : (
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
                  rollMs={options.tempo.rollMs}
                  disabled={!canHold(state, busy)}
                  onTap={() => {
                    setSelection(tapDie(state, selection, i));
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
                  if (button.action) commit(button.action);
                }}
              >
                {!myTurn
                  ? `${match.names[state.current] ?? ''} ist dran`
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
    </div>
  );
}
