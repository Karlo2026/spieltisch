import { kniffelGame, type BotProfile, type RunResult } from '@kniffel/bots';
import type { Entrant as CoreEntrant } from '@spieltisch/core';
import { simulation as plan, tournament as tournamentPlan } from '@spieltisch/sim';
import { createRunner, DEFAULT_WORKERS } from '@spieltisch/sim/node';
import { loadTable } from './table-file.ts';

export { DEFAULT_WORKERS };

export type Entrant = CoreEntrant<BotProfile>;

/** Rechnet Pakete in Worker-Threads (`worker.ts`); jeder Worker lädt die Tabelle einmal. */
export const runner = createRunner(kniffelGame, new URL('./worker.ts', import.meta.url), loadTable);

type KniffelRun = ReturnType<typeof simulation>;

export const simulation = (seats: readonly Entrant[], games: number, seed: number) =>
  plan(kniffelGame, seats, games, seed);

export const tournament = (
  entrants: readonly Entrant[],
  playerCount: number,
  games: number,
  seed: number,
) => tournamentPlan(kniffelGame, entrants, playerCount, games, seed);

/** Rechnet alle Pakete eines Laufs; das Ergebnis ist unabhängig von der Worker-Zahl. */
export function execute(run: KniffelRun, workers: number): Promise<RunResult> {
  return runner.execute(run, workers);
}
