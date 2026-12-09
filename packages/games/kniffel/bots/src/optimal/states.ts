import {
  categoryPoints,
  CATEGORIES,
  UPPER_CATEGORIES,
  type RuleOptions,
  type Sheet,
} from '@kniffel/engine';
import { FIRST_ROLL, ROLL_COUNT, SETS } from './multisets.ts';

export const FIELD_COUNT = CATEGORIES.length;
export const UPPER_COUNT = UPPER_CATEGORIES.length;
export const FULL_MASK = 2 ** FIELD_COUNT - 1;

/**
 * Ein Zustand sind die belegten Felder (13 Bit) und die obere Summe, gekappt an der Bonusschwelle.
 * Mehr braucht es nicht, um die restlichen Punkte zu bestimmen.
 */
export function stateCount(rules: RuleOptions): number {
  return (FULL_MASK + 1) * (rules.upperBonusThreshold + 1);
}

export function stateIndex(mask: number, upper: number, rules: RuleOptions): number {
  return mask * (rules.upperBonusThreshold + 1) + upper;
}

export function stateOf(sheet: Sheet, rules: RuleOptions): { mask: number; upper: number } {
  let mask = 0;
  let upper = 0;
  CATEGORIES.forEach((category, field) => {
    const score = sheet.scores[category];
    if (score === null) return;
    mask |= 1 << field;
    if (field < UPPER_COUNT) upper += score;
  });
  return { mask, upper: Math.min(upper, rules.upperBonusThreshold) };
}

/** `[wurf * 13 + feld]`: Punkte jedes Wurfs in jedem Feld. */
export function pointsTable(rules: RuleOptions): Uint8Array {
  if (rules.joker || rules.extraKniffelBonus) {
    throw new Error('Die Tabelle kennt keine Zusatz-Kniffel (siehe ADR 0005)');
  }
  const points = new Uint8Array(ROLL_COUNT * FIELD_COUNT);
  for (let roll = 0; roll < ROLL_COUNT; roll++) {
    const dice = SETS[FIRST_ROLL + roll] ?? [];
    CATEGORIES.forEach((category, field) => {
      points[roll * FIELD_COUNT + field] = categoryPoints(category, dice, rules);
    });
  }
  return points;
}
