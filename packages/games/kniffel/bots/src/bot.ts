import type { Rng } from '@spieltisch/core';
import type { Action, GameState } from '@kniffel/engine';

/**
 * Gemeinsame Schnittstelle aller Bots (Strategy-Muster). Bots sind zustandslos. Bei Kniffel ist
 * nichts verdeckt, ihre Sicht ist deshalb der ganze Spielstand.
 */
export interface Bot {
  chooseAction(view: GameState, legal: readonly Action[], rng: Rng): Action;
}

/** Zufällige Wahl aus einer nicht leeren Liste. */
export function pickRandom<T>(items: readonly T[], rng: Rng): T {
  const item = items[rng.nextInt(items.length)];
  if (item === undefined) {
    throw new Error('Aus einer leeren Liste kann nicht gewählt werden');
  }
  return item;
}
