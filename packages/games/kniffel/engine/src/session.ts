import { at } from './list.ts';
import type { Rng } from '@spieltisch/core';
import { nextPlayer, type PlayerId } from './state.ts';

/** Wer die erste Partie einer Sitzung beginnt, wird gelost. */
export function chooseFirstStarter(playerCount: number, rng: Rng): PlayerId {
  return rng.nextInt(playerCount);
}

/** Spielstand einer Sitzung: Summe der Platzierungspunkte, Nummer der Partie, wer anfängt. */
export interface Scoreboard {
  readonly totals: readonly number[];
  /** Nummer der laufenden bzw. nächsten Partie, beginnend bei 1. */
  readonly game: number;
  readonly starter: PlayerId;
}

export function newScoreboard(playerCount: number, rng: Rng): Scoreboard {
  return {
    totals: Array.from({ length: playerCount }, () => 0),
    game: 1,
    starter: chooseFirstStarter(playerCount, rng),
  };
}

/** Bucht eine gewertete Partie; der Anfang wandert im Uhrzeigersinn weiter. */
export function recordGame(board: Scoreboard, placementPoints: readonly number[]): Scoreboard {
  return {
    totals: board.totals.map((total, player) => total + at(placementPoints, player)),
    game: board.game + 1,
    starter: nextPlayer(board.starter, board.totals.length),
  };
}
