import { describe, expect, it } from 'vitest';
import { CATEGORIES } from './categories.ts';
import { RULES } from './rules.ts';
import { EMPTY_SHEET, openCategories, sheetTotals } from './sheet.ts';
import { rulesWith, sheet } from './test-support.ts';

const upper = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 };

describe('Summen und Bonus', () => {
  it('gibt ab genau 63 oben den Bonus 35', () => {
    expect(sheetTotals(sheet(upper), RULES)).toMatchObject({
      upperSum: 63,
      upperBonus: 35,
      upper: 98,
    });
    expect(sheetTotals(sheet({ ...upper, ones: 2 }), RULES).upperBonus).toBe(0);
  });

  it('gibt den Bonus schon vor dem letzten oberen Feld', () => {
    expect(sheetTotals(sheet({ fours: 20, fives: 25, sixes: 18 }), RULES).upperBonus).toBe(35);
  });

  it('folgt anderen Bonus-Schaltern', () => {
    const rules = rulesWith({ upperBonus: 50, upperBonusThreshold: 60 });
    expect(sheetTotals(sheet({ ...upper, ones: 0 }), rules).upperBonus).toBe(50);
  });

  it('addiert unteren Teil und Zusatzbonus', () => {
    const totals = sheetTotals(sheet({ ones: 3, kniffel: 50, chance: 20 }, 100), RULES);
    expect(totals).toMatchObject({ upper: 3, lower: 170, total: 173 });
  });

  it('zählt gestrichene Felder als belegt', () => {
    expect(openCategories(EMPTY_SHEET)).toEqual(CATEGORIES);
    expect(openCategories(sheet({ kniffel: 0 }))).not.toContain('kniffel');
  });
});
