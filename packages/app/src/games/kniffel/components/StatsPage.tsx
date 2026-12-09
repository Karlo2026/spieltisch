import type { Level } from '@kniffel/bots';
import { Page } from '../../../ui/Page.tsx';
import { StatsTable } from '../../../ui/StatsTable.tsx';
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

export function StatsPage({ stats, levels, onBack }: StatsPageProps) {
  const { games } = stats;
  const per = (sum: number): string => number(sum / Math.max(1, games));
  const percent = (sum: number): string =>
    `${String(Math.round((100 * sum) / Math.max(1, games)))} %`;
  return (
    <Page title="Statistik" onBack={onBack} note="Gespeichert nur auf diesem Gerät.">
      {games === 0 ? (
        <p>Noch keine Partie zu Ende gespielt.</p>
      ) : (
        <>
          <StatsTable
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
          <StatsTable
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
          <StatsTable
            rows={CATEGORIES.map((c, i) => [FIELD_NAMES[c], per(stats.fields[i] ?? 0)] as const)}
          />
          <h2>Ø je Runde</h2>
          <StatsTable
            rows={stats.rounds.map((sum, i) => [`Runde ${String(i + 1)}`, per(sum)] as const)}
          />
        </>
      )}
    </Page>
  );
}
