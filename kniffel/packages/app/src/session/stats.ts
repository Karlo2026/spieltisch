import { CATEGORIES, KNIFFEL_POINTS, sheetTotals } from '@kniffel/engine';
import { HUMAN, type Match } from './match.ts';

interface LevelStats {
  readonly games: number;
  readonly totalSum: number;
  readonly wins: number;
}

/** Nur Summen; die Durchschnitte rechnet die Anzeige aus. */
export interface Stats extends LevelStats {
  readonly placementSum: number;
  readonly best: number;
  readonly bonuses: number;
  readonly kniffels: number;
  readonly fields: readonly number[];
  readonly rounds: readonly number[];
  readonly levels: Readonly<Record<string, LevelStats>>;
}

const zeros = (): number[] => new Array<number>(CATEGORIES.length).fill(0);

export const EMPTY_STATS: Stats = {
  games: 0,
  totalSum: 0,
  wins: 0,
  placementSum: 0,
  best: 0,
  bonuses: 0,
  kniffels: 0,
  fields: zeros(),
  rounds: zeros(),
  levels: {},
};

/** Bucht eine beendete Partie des Menschen. */
export function addGame(stats: Stats, match: Match): Stats {
  const sheet = match.state.sheets[HUMAN];
  if (match.result === null || sheet === undefined) return stats;
  const { total, upperBonus } = sheetTotals(sheet, match.state.rules);
  const winners = match.result.places.filter((p) => p === 1).length;
  const win = match.result.places[HUMAN] === 1 ? 1 / winners : 0;
  const level = stats.levels[match.level] ?? { games: 0, totalSum: 0, wins: 0 };
  return {
    games: stats.games + 1,
    totalSum: stats.totalSum + total,
    wins: stats.wins + win,
    placementSum: stats.placementSum + (match.result.placementPoints[HUMAN] ?? 0),
    best: Math.max(stats.best, total),
    bonuses: stats.bonuses + (upperBonus > 0 ? 1 : 0),
    kniffels: stats.kniffels + (sheet.scores.kniffel === KNIFFEL_POINTS ? 1 : 0),
    fields: CATEGORIES.map((c, i) => (stats.fields[i] ?? 0) + (sheet.scores[c] ?? 0)),
    rounds: stats.rounds.map((sum, i) => sum + (match.myRounds[i] ?? 0)),
    levels: {
      ...stats.levels,
      [match.level]: {
        games: level.games + 1,
        totalSum: level.totalSum + total,
        wins: level.wins + win,
      },
    },
  };
}

export function parseStats(data: unknown): Stats | null {
  const stats = data as Partial<Stats> | null;
  return typeof stats?.games === 'number' ? { ...EMPTY_STATS, ...stats } : null;
}
