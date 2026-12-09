import { createRng, type Rng } from '@spieltisch/core';
import {
  applyAction,
  legalActions,
  sheetTotals,
  startGame,
  type Action,
  type Dice,
  type GameState,
  openCategories,
  type Sheet,
} from '@kniffel/engine';
import type { Bot } from '../bot.ts';

/** Ein Spieler allein am Tisch mit diesem Zettel, mitten im Zug oder davor. */
export function soloState(
  sheet: Sheet,
  rules: GameState['rules'],
  turn: { dice: Dice; rolls: number } | null = null,
): GameState {
  const start = startGame({ playerCount: 1, starter: 0, rules }, createRng(1));
  // Ein voller Zettel heißt: Dieser Spieler ist schon fertig.
  const phase = openCategories(sheet).length === 0 ? ({ kind: 'gameOver' } as const) : start.phase;
  return { ...start, sheets: [sheet], phase, dice: turn?.dice ?? null, rolls: turn?.rolls ?? 0 };
}

/**
 * Spielt einen Spieler allein zu Ende (erst `first`, falls gegeben, dann `bot`) und liefert seine
 * Endsumme. Bei Kniffel stören sich die Spieler nicht, deshalb genügt das für jeden Mitspieler.
 */
export function playOut(start: GameState, first: Action | null, bot: Bot, rng: Rng): number {
  let state = start;
  let action = first;
  while (state.phase.kind !== 'gameOver') {
    action ??= bot.chooseAction(state, legalActions(state), rng);
    state = applyAction(state, action, rng).state;
    action = null;
  }
  const sheet = state.sheets[0];
  return sheet === undefined ? 0 : sheetTotals(sheet, state.rules).total;
}
