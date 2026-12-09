import { CATEGORIES, LOWER_CATEGORIES, UPPER_CATEGORIES, type Category } from './categories.ts';
import type { RuleOptions } from './rules.ts';

/** Spalte eines Spielers auf dem Block. */
export interface Sheet {
  /** `null`: noch frei. 0: gestrichen. */
  readonly scores: Readonly<Record<Category, number | null>>;
  /** Summe der Zusatz-Boni für weitere Kniffel. */
  readonly extraBonus: number;
}

export interface SheetTotals {
  readonly upperSum: number;
  readonly upperBonus: number;
  readonly upper: number;
  readonly lower: number;
  readonly total: number;
}

export const EMPTY_SHEET: Sheet = {
  scores: Object.fromEntries(CATEGORIES.map((c) => [c, null])) as Record<Category, null>,
  extraBonus: 0,
};

export function openCategories(sheet: Sheet): readonly Category[] {
  return CATEGORIES.filter((category) => sheet.scores[category] === null);
}

export function sheetTotals(sheet: Sheet, rules: RuleOptions): SheetTotals {
  const sumOf = (categories: readonly Category[]): number =>
    categories.reduce((sum, category) => sum + (sheet.scores[category] ?? 0), 0);

  const upperSum = sumOf(UPPER_CATEGORIES);
  const upperBonus = upperSum >= rules.upperBonusThreshold ? rules.upperBonus : 0;
  const upper = upperSum + upperBonus;
  const lower = sumOf(LOWER_CATEGORIES) + sheet.extraBonus;
  return { upperSum, upperBonus, upper, lower, total: upper + lower };
}
