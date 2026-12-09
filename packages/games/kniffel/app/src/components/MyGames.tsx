import { CATEGORIES } from '@kniffel/engine';
import { CATEGORY_LABELS, type EntrantSummary } from '@kniffel/bots';
import type { Stats } from '../session/stats.ts';
import { signed } from '../session/texts.ts';

interface MyGamesProps {
  readonly stats: Stats;
  /** Der OptimalBot, in derselben Weise gemessen. */
  readonly optimal: EntrantSummary;
}

const one = (value: number): string => value.toFixed(1).replace('.', ',');

function Rows({
  labels,
  mine,
  best,
}: {
  readonly labels: readonly string[];
  readonly mine: readonly number[];
  readonly best: readonly number[];
}) {
  return (
    <tbody>
      {labels.map((label, i) => {
        const gap = (mine[i] ?? 0) - (best[i] ?? 0);
        return (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{one(mine[i] ?? 0)}</td>
            <td>{one(best[i] ?? 0)}</td>
            <td className={gap < -2 ? 'loss' : undefined}>{signed(Math.round(gap * 10) / 10)}</td>
          </tr>
        );
      })}
    </tbody>
  );
}

/** Deine Durchschnitte neben denen des OptimalBot: Wo lässt du Punkte liegen? */
export function MyGames({ stats, optimal }: MyGamesProps) {
  const games = Math.max(1, stats.games);
  const per = (sums: readonly number[]): number[] => sums.map((sum) => sum / games);
  const head = (
    <thead>
      <tr>
        <th />
        <th>Du</th>
        <th>Optimal</th>
        <th>±</th>
      </tr>
    </thead>
  );
  return (
    <div className="paper">
      <p className="paper-title">Meine Partien ({stats.games})</p>
      <table className="figures compare">
        {head}
        <Rows labels={['Ø Endsumme']} mine={[stats.totalSum / games]} best={[optimal.score.mean]} />
      </table>
      <h3>Je Feld</h3>
      <table className="figures compare">
        {head}
        <Rows
          labels={CATEGORIES.map((c) => CATEGORY_LABELS[c])}
          mine={per(stats.fields)}
          best={optimal.fields.map((f) => f.mean)}
        />
      </table>
      <h3>Je Runde</h3>
      <table className="figures compare">
        {head}
        <Rows
          labels={stats.rounds.map((_, i) => `Runde ${String(i + 1)}`)}
          mine={per(stats.rounds)}
          best={optimal.rounds}
        />
      </table>
      <p className="paper-note">
        Der Bonus steckt in der Runde, in der er erreicht wird; deshalb weichen Felder und Runden
        beim oberen Teil leicht ab.
      </p>
    </div>
  );
}
