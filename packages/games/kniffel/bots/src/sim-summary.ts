import { ROUNDS, type EntrantTally } from './sim-tally.ts';

const BIN_WIDTH = 10;

/** Kennzahlen eines Teilnehmers; Quoten und Anteile liegen zwischen 0 und 1. */
export interface EntrantSummary {
  readonly id: string;
  readonly games: number;
  readonly score: {
    readonly mean: number;
    readonly standardError: number;
    readonly median: number;
    readonly deviation: number;
    readonly min: number;
    readonly max: number;
    /** Häufigkeit je 10er-Schritt, beginnend beim untersten belegten. */
    readonly distribution: readonly { readonly from: number; readonly games: number }[];
  };
  /** Ø Punktzuwachs je Runde 1 bis 13. */
  readonly rounds: readonly number[];
  /** [Runde][Feld]: Anteil der Partien, in denen das Feld in dieser Runde belegt wurde. */
  readonly fieldByRound: readonly (readonly number[])[];
  /** Je Feld in Blockreihenfolge. */
  readonly fields: readonly { readonly mean: number; readonly strikeRate: number }[];
  readonly bonusRate: number;
  readonly kniffelRate: number;
  readonly winRate: number;
  readonly placement: number;
}

/** Wert an Position `index` der sortierten Endsummen, aus dem Histogramm gelesen. */
function valueAt(histogram: readonly number[], index: number): number {
  let seen = 0;
  for (let value = 0; value < histogram.length; value++) {
    seen += histogram[value] ?? 0;
    if (seen > index) return value;
  }
  return 0;
}

function scoreSummary(histogram: readonly number[], n: number): EntrantSummary['score'] {
  const sum = histogram.reduce((total, count, value) => total + count * value, 0);
  const mean = sum / n;
  const squares = histogram.reduce((total, count, value) => total + count * (value - mean) ** 2, 0);
  const deviation = n > 1 ? Math.sqrt(squares / (n - 1)) : 0;
  const min = valueAt(histogram, 0);
  const max = valueAt(histogram, n - 1);
  const first = Math.floor(min / BIN_WIDTH) * BIN_WIDTH;
  const bins = Math.floor((max - first) / BIN_WIDTH) + 1;
  return {
    mean,
    standardError: deviation / Math.sqrt(n),
    median:
      (valueAt(histogram, Math.floor((n - 1) / 2)) + valueAt(histogram, Math.floor(n / 2))) / 2,
    deviation,
    min,
    max,
    distribution: Array.from({ length: bins }, (_, i) => {
      const from = first + i * BIN_WIDTH;
      return {
        from,
        games: histogram.slice(from, from + BIN_WIDTH).reduce((total, count) => total + count, 0),
      };
    }),
  };
}

export function summarize(id: string, tally: EntrantTally): EntrantSummary {
  const n = tally.games;
  const share = (value: number): number => (n === 0 ? 0 : value / n);
  return {
    id,
    games: n,
    score: scoreSummary(tally.totals, Math.max(1, n)),
    rounds: tally.roundPoints.map(share),
    fieldByRound: tally.fieldByRound.map((row) => row.map(share)),
    fields: Array.from({ length: ROUNDS }, (_, field) => ({
      mean: share(tally.fieldPoints[field] ?? 0),
      strikeRate: share(tally.fieldStrikes[field] ?? 0),
    })),
    bonusRate: share(tally.bonuses),
    kniffelRate: share(tally.kniffels),
    winRate: share(tally.wins),
    placement: share(tally.placementSum),
  };
}
