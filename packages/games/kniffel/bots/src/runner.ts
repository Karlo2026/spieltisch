import type { Rng } from '@spieltisch/core';
import { applyAction, legalActions, type GameEvent, type GameState } from '@kniffel/engine';
import type { Bot } from './bot.ts';

/**
 * Spielt eine Partie mit Bots zu Ende; `bots[i]` sitzt auf Platz i.
 * `observe` sieht nach jeder Aktion die Ereignisse und den neuen Stand (für die Statistik).
 */
export function playGame(
  start: GameState,
  bots: readonly Bot[],
  rng: Rng,
  observe?: (events: readonly GameEvent[], state: GameState) => void,
): GameState {
  let state = start;
  while (state.phase.kind !== 'gameOver') {
    const bot = bots[state.current];
    if (bot === undefined) {
      throw new Error(`Kein Bot auf Platz ${String(state.current)}`);
    }
    const action = bot.chooseAction(state, legalActions(state), rng);
    const result = applyAction(state, action, rng);
    state = result.state;
    observe?.(result.events, state);
  }
  return state;
}
