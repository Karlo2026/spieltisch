import { applyAction, legalActions, type GameState, type Rng } from '@kniffel/engine';
import type { Bot } from './bot.ts';

/** Spielt eine Partie mit Bots zu Ende; `bots[i]` sitzt auf Platz i. */
export function playGame(start: GameState, bots: readonly Bot[], rng: Rng): GameState {
  let state = start;
  while (state.phase.kind !== 'gameOver') {
    const bot = bots[state.current];
    if (bot === undefined) {
      throw new Error(`Kein Bot auf Platz ${String(state.current)}`);
    }
    const action = bot.chooseAction(state, legalActions(state), rng);
    state = applyAction(state, action, rng).state;
  }
  return state;
}
