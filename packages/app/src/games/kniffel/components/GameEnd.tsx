import type { GameScore } from '@kniffel/engine';
import { SessionSheet } from '../../../ui/SessionSheet.tsx';
import { signed } from '../session/texts.ts';

interface GameEndProps {
  readonly names: readonly string[];
  /** Sitzungspunkte aller Spieler. */
  readonly totals: readonly number[];
  readonly result: GameScore;
  /** Zeile unter der Tabelle: Änderung der Stärke, im dynamischen Modus die nächsten Gegner. */
  readonly note: string;
  /** `null`: Ein anderer entscheidet über die nächste Partie. */
  readonly onNext: (() => void) | null;
}

/** Partieende als Leiste unter dem Block; er rückt zusammen und bleibt ganz sichtbar. */
export function GameEnd({ names, totals, result, note, onNext }: GameEndProps) {
  return (
    <div className="game-end" role="dialog" aria-label="Partieende">
      <table className="results">
        <tbody>
          {result.ranking.map((player) => (
            <tr key={player}>
              <td>{result.places[player]}.</td>
              <td>{names[player]}</td>
              <td className="num">{result.totals[player]}</td>
              <td className="num">{signed(result.placementPoints[player] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {note === '' ? null : <p className="rating-line">{note}</p>}
      <SessionSheet label="Sitzungszettel" names={names} totals={totals} format={signed} />
      {onNext === null ? null : (
        <button type="button" className="main-button primary" onClick={onNext}>
          Nächste Partie
        </button>
      )}
    </div>
  );
}
