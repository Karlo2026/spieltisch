import type { Category } from './categories.ts';
import { RULES, type RuleOptions } from './rules.ts';
import { createRng } from '@spieltisch/core';
import { startGame } from './setup.ts';
import { EMPTY_SHEET, type Sheet } from './sheet.ts';
import type { GameState } from './state.ts';

/** Zettel mit den genannten Einträgen, alles andere frei. */
export function sheet(scores: Partial<Record<Category, number>>, extraBonus = 0): Sheet {
  return { scores: { ...EMPTY_SHEET.scores, ...scores }, extraBonus };
}

/** Neue Partie, Spieler 0 beginnt; einzelne Teile des Zustands lassen sich vorgeben. */
export function game(
  playerCount: number,
  overrides: Partial<GameState> = {},
  rules: RuleOptions = RULES,
): GameState {
  return { ...startGame({ playerCount, starter: 0, rules }, createRng(1)), ...overrides };
}

export function rulesWith(changes: Partial<RuleOptions>): RuleOptions {
  return { ...RULES, ...changes };
}
