import { CATEGORIES } from '@kniffel/engine';

export const ROUNDS = CATEGORIES.length;

/**
 * Gesammelte Summen eines Teilnehmers. Statt jede Partie aufzuheben, wird nur addiert; so passen
 * auch 100.000 Partien in den Speicher des iPhones.
 */
export interface EntrantTally {
  /** Gespielte Plätze (ein Teilnehmer kann mehrfach am Tisch sitzen). */
  games: number;
  /** Häufigkeit je Endsumme (Index = Punkte); daraus folgen alle Kennzahlen der Endsumme. */
  totals: number[];
  /** Punktzuwachs je Runde, samt Bonus in der Runde, in der er erreicht wird. */
  roundPoints: number[];
  /** [Runde][Feld]: wie oft das Feld in dieser Runde belegt wurde. */
  fieldByRound: number[][];
  fieldPoints: number[];
  fieldStrikes: number[];
  bonuses: number;
  kniffels: number;
  /** Siege; ein geteilter erster Platz zählt anteilig. */
  wins: number;
  placementSum: number;
  placementSquares: number;
}

export interface Tally {
  games: number;
  entrants: EntrantTally[];
  /** pairWins[a][b]: wie oft a vor b lag; Gleichstand zählt für beide halb. */
  pairWins: number[][];
}

const zeros = (length: number): number[] => new Array<number>(length).fill(0);

function emptyEntrantTally(): EntrantTally {
  return {
    games: 0,
    totals: [],
    roundPoints: zeros(ROUNDS),
    fieldByRound: Array.from({ length: ROUNDS }, () => zeros(ROUNDS)),
    fieldPoints: zeros(ROUNDS),
    fieldStrikes: zeros(ROUNDS),
    bonuses: 0,
    kniffels: 0,
    wins: 0,
    placementSum: 0,
    placementSquares: 0,
  };
}

export function emptyTally(entrantCount: number): Tally {
  return {
    games: 0,
    entrants: Array.from({ length: entrantCount }, emptyEntrantTally),
    pairWins: Array.from({ length: entrantCount }, () => zeros(entrantCount)),
  };
}

export function add(list: number[], index: number, value: number): void {
  list[index] = (list[index] ?? 0) + value;
}

function addList(into: number[], from: readonly number[]): void {
  for (let i = 0; i < from.length; i++) add(into, i, from[i] ?? 0);
}

const SCALARS = [
  'games',
  'bonuses',
  'kniffels',
  'wins',
  'placementSum',
  'placementSquares',
] as const;
const LISTS = ['totals', 'roundPoints', 'fieldPoints', 'fieldStrikes'] as const;

/** Addiert `from` auf `into`. Immer in Paketreihenfolge, damit auch Brüche gleich ausfallen. */
export function mergeInto(into: Tally, from: Tally): Tally {
  into.games += from.games;
  from.entrants.forEach((source, e) => {
    const target = into.entrants[e];
    if (target === undefined) throw new Error('Tallies passen nicht zusammen');
    for (const key of SCALARS) target[key] += source[key];
    for (const key of LISTS) addList(target[key], source[key]);
    source.fieldByRound.forEach((row, round) => {
      addList(target.fieldByRound[round] ?? [], row);
    });
  });
  from.pairWins.forEach((row, a) => {
    addList(into.pairWins[a] ?? [], row);
  });
  return into;
}
