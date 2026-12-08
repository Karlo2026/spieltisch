import { KNIFFEL_POINTS, UPPER_CATEGORIES, type Category } from './categories.ts';
import type { Dice } from './dice.ts';
import { categoryPoints, isKniffel } from './points.ts';
import type { RuleOptions } from './rules.ts';
import { openCategories, type Sheet } from './sheet.ts';

export interface Entry {
  readonly category: Category;
  readonly points: number;
}

/** Joker-Regel: gilt für einen Kniffel, wenn das Kniffelfeld schon belegt ist. */
function jokerCategories(sheet: Sheet, dice: Dice): readonly Category[] {
  const open = openCategories(sheet);
  const matching = UPPER_CATEGORIES[(dice[0] ?? 1) - 1];
  if (matching !== undefined && open.includes(matching)) {
    return [matching];
  }
  const lower = open.filter((c) => !(UPPER_CATEGORIES as readonly Category[]).includes(c));
  return lower.length > 0 ? lower : open;
}

/**
 * Wohin dieser Wurf eingetragen werden darf und mit wie vielen Punkten.
 * Grundlage für die erlaubten Aktionen und die Vorschau im Block.
 */
export function possibleEntries(sheet: Sheet, dice: Dice, rules: RuleOptions): readonly Entry[] {
  const asJoker = rules.joker && isKniffel(dice) && sheet.scores.kniffel !== null;
  const categories = asJoker ? jokerCategories(sheet, dice) : openCategories(sheet);
  return categories.map((category) => ({
    category,
    points: categoryPoints(category, dice, rules, asJoker),
  }));
}

/** Zusatzbonus, den dieser Wurf beim Eintragen bringt. */
export function extraKniffelBonus(sheet: Sheet, dice: Dice, rules: RuleOptions): number {
  const earned =
    rules.extraKniffelBonus && isKniffel(dice) && sheet.scores.kniffel === KNIFFEL_POINTS;
  return earned ? KNIFFEL_POINTS : 0;
}
