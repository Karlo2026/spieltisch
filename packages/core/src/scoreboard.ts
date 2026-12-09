import type { Rng } from './rng.ts';

/** Wer in der ersten Runde oder Partie einer Sitzung anfängt, wird gelost. */
export function chooseFirst(playerCount: number, rng: Rng): number {
  return rng.nextInt(playerCount);
}

/**
 * Spielstand einer Sitzung: Summe der Platzierungspunkte, Nummer der laufenden bzw. nächsten
 * Runde oder Partie (ab 1) und wer anfängt (Blanko: Geber, Kniffel: Starter).
 */
export interface Scoreboard {
  readonly totals: readonly number[];
  readonly round: number;
  readonly first: number;
}

export function newScoreboard(playerCount: number, rng: Rng): Scoreboard {
  return {
    totals: Array.from({ length: playerCount }, () => 0),
    round: 1,
    first: chooseFirst(playerCount, rng),
  };
}

/** Bucht eine gewertete Runde: Punkte summieren, nächste Runde, der Anfang wandert weiter. */
export function recordScore(board: Scoreboard, placementPoints: readonly number[]): Scoreboard {
  return {
    totals: board.totals.map((total, player) => total + (placementPoints[player] ?? 0)),
    round: board.round + 1,
    first: (board.first + 1) % board.totals.length,
  };
}
