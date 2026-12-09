import type { Match } from '../session/match.ts';
import { signed } from '../session/texts.ts';
import { SessionSheet } from '../../../ui/SessionSheet.tsx';

interface GameEndProps {
  readonly match: Match;
  /** Zeile unter der Tabelle: Änderung der Stärke, im dynamischen Modus die nächsten Gegner. */
  readonly note: string;
  readonly onNext: () => void;
}

/** Partieende als Leiste unter dem Block; er rückt zusammen und bleibt ganz sichtbar. */
export function GameEnd({ match, note, onNext }: GameEndProps) {
  const { result, names } = match;
  if (result === null) return null;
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
      <p className="rating-line">{note}</p>
      <SessionSheet
        label="Sitzungszettel"
        names={names}
        totals={match.board.totals}
        format={signed}
      />
      <button type="button" className="main-button primary" onClick={onNext}>
        Nächste Partie
      </button>
    </div>
  );
}
