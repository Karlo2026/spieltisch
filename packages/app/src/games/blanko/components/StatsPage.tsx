import type { Level } from '@blanko/bots';
import { Page } from '../../../ui/Page.tsx';
import { StatsTable } from '../../../ui/StatsTable.tsx';
import type { Stats } from '../session/stats.ts';

interface StatsPageProps {
  readonly stats: Stats;
  readonly levels: readonly Level[];
  readonly rating: number;
  readonly onBack: () => void;
}

const average = (sum: number, count: number): string =>
  count === 0 ? '–' : (sum / count).toFixed(2);

/** Statistik über alle Sitzungen auf diesem Gerät. */
export function StatsPage({ stats, levels, rating, onBack }: StatsPageProps) {
  const rows = [
    ...levels.map((l) => ({ key: l.level, label: l.label })),
    { key: 'dynamisch', label: 'Dynamisch' },
  ];
  const winRate = stats.rounds === 0 ? '–' : `${((stats.wins / stats.rounds) * 100).toFixed(0)} %`;
  return (
    <Page title="Statistik" onBack={onBack} note="Gespeichert nur auf diesem Gerät.">
      <StatsTable
        rows={[
          ['Deine Stärke', String(Math.round(rating))],
          ['Sitzungen', String(stats.sessions)],
          ['Runden', String(stats.rounds)],
          ['Rundensiege', winRate],
          ['Ø Platzierungspunkte', average(stats.placementPoints, stats.rounds)],
          ...rows.map((row): readonly [string, string] => {
            const entry = stats.byLevel[row.key];
            return [
              `Ø ${row.label}`,
              entry === undefined
                ? '–'
                : `${average(entry.placementPoints, entry.rounds)} (${String(entry.rounds)} Runden)`,
            ];
          }),
        ]}
      />
    </Page>
  );
}
