import type { Rng } from '@spieltisch/core';
import { CATEGORIES } from '@kniffel/engine';
import type { ChooseAction } from '../session/bot-client.ts';
import { HUMAN, type Match } from '../session/match.ts';
import type { PlayerRating } from '../session/rating.ts';
import { signed } from '../session/texts.ts';
import type { Tempo } from '../session/tempo.ts';
import { useTurns } from '../session/use-turns.ts';
import { GameEnd } from './GameEnd.tsx';
import { KniffelTable } from './KniffelTable.tsx';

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
  const myTurn = state.phase.kind !== 'gameOver' && state.current === HUMAN;
  const busy = rolling !== null;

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
      <KniffelTable
        names={match.names}
        state={state}
        me={HUMAN}
        selection={selection}
        setSelection={setSelection}
        rolling={rolling}
        held={myTurn ? selection.held : botHeld}
        status={status}
        fresh={fresh}
        rollMs={options.tempo.rollMs}
        onCommit={commit}
        end={
          match.result !== null && !busy ? (
            <GameEnd
              names={match.names}
              totals={match.board.totals}
              result={match.result}
              note={`Deine Stärke ${String(Math.round(rating.rating))} (${signed(Math.round(match.ratingChange ?? 0))})${nextOpponent === null ? '' : ` · nächste Gegner: ${String(Math.round(nextOpponent))}`}`}
              onNext={onNext}
            />
          ) : null
        }
      />
    </div>
  );
}
