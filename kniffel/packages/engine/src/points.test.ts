import { describe, expect, it } from 'vitest';
import { CATEGORIES, UPPER_CATEGORIES } from './categories.ts';
import { categoryPoints } from './points.ts';
import { RULES } from './rules.ts';
import { rulesWith } from './test-support.ts';

const points = (category: (typeof CATEGORIES)[number], dice: number[]): number =>
  categoryPoints(category, dice, RULES);

describe('oberer Teil', () => {
  it('zählt nur die Augen der jeweiligen Zahl', () => {
    const dice = [1, 3, 3, 6, 3];
    expect(UPPER_CATEGORIES.map((c) => points(c, dice))).toEqual([1, 0, 9, 0, 0, 6]);
  });
});

describe('unterer Teil', () => {
  it('Dreier- und Viererpasch zählen alle Augen, auch bei mehr gleichen', () => {
    expect(points('threeOfAKind', [2, 2, 2, 5, 6])).toBe(17);
    expect(points('threeOfAKind', [2, 2, 5, 5, 6])).toBe(0);
    expect(points('fourOfAKind', [4, 4, 4, 4, 1])).toBe(17);
    expect(points('fourOfAKind', [4, 4, 4, 1, 1])).toBe(0);
    expect(points('threeOfAKind', [6, 6, 6, 6, 6])).toBe(30);
    expect(points('fourOfAKind', [6, 6, 6, 6, 6])).toBe(30);
  });

  it('Full House braucht drei gleiche und ein anderes Paar', () => {
    expect(points('fullHouse', [3, 5, 3, 5, 3])).toBe(25);
    expect(points('fullHouse', [3, 3, 3, 3, 5])).toBe(0);
  });

  it('ein Kniffel ist kein Full House, außer der Schalter ist an', () => {
    expect(points('fullHouse', [4, 4, 4, 4, 4])).toBe(0);
    const rules = rulesWith({ kniffelIsFullHouse: true });
    expect(categoryPoints('fullHouse', [4, 4, 4, 4, 4], rules)).toBe(25);
  });

  it('Kleine Straße sind vier Zahlen in Folge, Doppelte stören nicht', () => {
    expect(points('smallStraight', [3, 1, 4, 2, 3])).toBe(30);
    expect(points('smallStraight', [6, 5, 4, 3, 1])).toBe(30);
    expect(points('smallStraight', [1, 2, 3, 5, 6])).toBe(0);
  });

  it('Große Straße sind fünf in Folge und zählt auch als kleine', () => {
    expect(points('largeStraight', [2, 3, 4, 5, 6])).toBe(40);
    expect(points('smallStraight', [2, 3, 4, 5, 6])).toBe(30);
    expect(points('largeStraight', [1, 2, 3, 4, 6])).toBe(0);
  });

  it('Kniffel zählt 50, Chance alle Augen', () => {
    expect(points('kniffel', [2, 2, 2, 2, 2])).toBe(50);
    expect(points('kniffel', [2, 2, 2, 2, 3])).toBe(0);
    expect(points('chance', [1, 2, 3, 4, 6])).toBe(16);
  });
});
