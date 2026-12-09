import { createRng } from '@spieltisch/core';
import {
  CATEGORIES,
  legalActions,
  startGame,
  type Action,
  type Category,
  type GameState,
} from '@kniffel/engine';
import type { Bot } from './bot.ts';
import type { RuleParams } from './rule-params.ts';

export const PARAMS: RuleParams = {
  bonusWeight: 1.5,
  reserveWeight: 0.9,
  straightHunt: 0.8,
  kniffelHunt: 1,
  strikeCost: 8,
  strikeOrder: CATEGORIES,
};

/** Ein Spieler nach seinem Wurf; belegte Felder lassen sich vorgeben. */
export function rolled(
  dice: number[],
  rolls = 1,
  scores: Partial<Record<Category, number>> = {},
): GameState {
  const start = startGame({ playerCount: 1 }, createRng(1));
  const sheets = start.sheets.map((s) => ({ ...s, scores: { ...s.scores, ...scores } }));
  return { ...start, dice, rolls, sheets };
}

export function decide(bot: Bot, state: GameState): Action {
  return bot.chooseAction(state, legalActions(state), createRng(1));
}

export const hold = (pattern: string): Action => ({
  type: 'roll',
  held: Array.from({ length: pattern.length }, (_, i) => pattern[i] === 'x'),
});
export const score = (category: Category): Action => ({ type: 'score', category });
