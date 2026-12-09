import { blankoGame, type BotProfile, type Summary } from '@blanko/bots';
import type { Entrant } from '@spieltisch/core';
import { simulation as plan, tournament as tournamentPlan, type RunResult } from '@spieltisch/sim';
import { runner } from './runner.ts';

export type BlankoResult = RunResult<{ readonly summary: Summary }>;

export interface RunOptions {
  readonly games: number;
  readonly seed: number;
  readonly workers: number;
}

type BlankoEntrant = Entrant<BotProfile>;

/**
 * simulate: feste Besetzung, ein Platz je Eintrag in `seats`. Mehrfachnennung ist erlaubt,
 * etwa „basis,basis,zufall,zufall“; gleiche Profile werden zusammengefasst ausgewertet.
 */
export async function simulate(
  seats: readonly BlankoEntrant[],
  options: RunOptions,
): Promise<BlankoResult> {
  return await runner.execute(
    plan(blankoGame, seats, options.games, options.seed),
    options.workers,
  );
}

/** tournament: jede Runde eine neu geloste Besetzung, Ergebnis ist eine Elo-Wertung je Profil. */
export async function tournament(
  entrants: readonly BlankoEntrant[],
  playerCount: number,
  options: RunOptions,
): Promise<BlankoResult> {
  return await runner.execute(
    tournamentPlan(blankoGame, entrants, playerCount, options.games, options.seed),
    options.workers,
  );
}
