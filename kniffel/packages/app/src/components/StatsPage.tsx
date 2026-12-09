import type { Level } from '@kniffel/bots';
import { DYNAMIC } from '../session/match.ts';
import { CATEGORIES } from '@kniffel/engine';
import type { Stats } from '../session/stats.ts';
import { FIELD_NAMES, signed } from '../session/texts.ts';

interface StatsPageProps {
  readonly stats: Stats;
  readonly levels: readonly Level[];
  readonly onBack: () => void;
}

const number = (value: number): string => value.toFixed(1).replace('.', ',');

function Table({ rows }: { readonly rows: readonly (readonly [string, string])[] }) {
  return (
    <table>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <td>{label}</td>
            <td className="num">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function StatsPage({ stats, levels, onBack }: StatsPageProps) {
  const { games } = stats;
  const per = (sum: number): string => number(sum / Math.max(1, games));
  const percent = (sum: number): string =>
    `${String(Math.round((100 * sum) / Math.max(1, games)))} %`;
  return (
    <div className="overlay page">
      <h2>Statistik</h2>
      {games === 0 ? (
        <p>Noch keine Partie zu Ende gespielt.</p>
      ) : (
        <>
          <Table
            rows={[
              ['Partien', String(games)],
              ['Siegquote', percent(stats.wins)],
              ['Ø Platzierungspunkte', signed(stats.placementSum / games)],
              ['Ø Endsumme', per(stats.totalSum)],
              ['Bestwert', String(stats.best)],
              ['Bonusquote', percent(stats.bonuses)],
              ['Kniffel', String(stats.kniffels)],
            ]}
          />
          <h2>Ø je Stufe</h2>
          <Table
            rows={[...levels, { key: DYNAMIC, label: 'Dynamisch' }].flatMap((level) => {
              const entry = stats.levels[level.key];
              if (entry === undefined) return [];
              const average = number(entry.totalSum / entry.games);
              return [
                [
                  level.label,
                  `${average} (${String(entry.games)} ${entry.games === 1 ? 'Partie' : 'Partien'})`,
                ] as const,
              ];
            })}
          />
          <h2>Ø je Feld</h2>
          <Table
            rows={CATEGORIES.map((c, i) => [FIELD_NAMES[c], per(stats.fields[i] ?? 0)] as const)}
          />
          <h2>Ø je Runde</h2>
          <Table
            rows={stats.rounds.map((sum, i) => [`Runde ${String(i + 1)}`, per(sum)] as const)}
          />
        </>
      )}
      <p className="muted">Gespeichert nur auf diesem Gerät.</p>
      <button type="button" className="main-button" onClick={onBack}>
        Zurück
      </button>
    </div>
  );
}
