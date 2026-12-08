import type { Action } from './actions.ts';
import { DICE_COUNT, ROLLS_PER_TURN } from './dice.ts';
import { possibleEntries } from './entries.ts';
import { at } from './list.ts';
import type { GameState } from './state.ts';

/** Alle Haltemuster, bei denen mindestens ein Würfel neu fällt (A2). Nur einmal erzeugt. */
const REROLLS: readonly Action[] = Array.from({ length: 2 ** DICE_COUNT - 1 }, (_, mask) => ({
  type: 'roll',
  held: Array.from({ length: DICE_COUNT }, (_, i) => (mask & (1 << i)) !== 0),
}));

export function legalActions(state: GameState): readonly Action[] {
  if (state.phase.kind === 'gameOver') {
    return [];
  }
  // A1: Vor dem ersten Wurf gibt es nichts zu halten und nichts einzutragen.
  if (state.dice === null) {
    return REROLLS.slice(0, 1);
  }
  const entries = possibleEntries(at(state.sheets, state.current), state.dice, state.rules);
  const scores = entries.map(({ category }): Action => ({ type: 'score', category }));
  return state.rolls < ROLLS_PER_TURN ? [...REROLLS, ...scores] : scores;
}
