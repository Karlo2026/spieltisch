import type { Match } from '../session/match.ts';
import { signed } from '../session/texts.ts';
import { ScoreSheet } from './ScoreSheet.tsx';

interface GameEndProps {
  readonly match: Match;
  readonly onNext: () => void;
}

/** Partieende als Leiste unter dem Block; er rückt zusammen und bleibt ganz sichtbar. */
export function GameEnd({ match, onNext }: GameEndProps) {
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
      <ScoreSheet names={names} totals={match.board.totals} />
      <button type="button" className="main-button primary" onClick={onNext}>
        Nächste Partie
      </button>
    </div>
  );
}
