import { describe, expect, it } from 'vitest';
import { applyAction } from './apply.ts';
import { extraKniffelBonus, possibleEntries } from './entries.ts';
import { createRng } from '@spieltisch/core';
import { RULES } from './rules.ts';
import { game, rulesWith, sheet } from './test-support.ts';

const FOURS = [4, 4, 4, 4, 4];
const scored = sheet({ kniffel: 50 });
const joker = rulesWith({ joker: true, extraKniffelBonus: true });
const categories = (s = scored, rules = joker): string[] =>
  possibleEntries(s, FOURS, rules).map((e) => e.category);

describe('weitere Kniffel nach den gewählten Regeln', () => {
  it('bringen weder Bonus noch Joker', () => {
    expect(extraKniffelBonus(scored, FOURS, RULES)).toBe(0);
    const entries = possibleEntries(scored, FOURS, RULES);
    expect(entries).toHaveLength(12);
    expect(entries.find((e) => e.category === 'largeStraight')?.points).toBe(0);
  });
});

describe('Schalter Zusatzbonus', () => {
  it('gibt 50, aber nur wenn im Kniffelfeld 50 stehen', () => {
    expect(extraKniffelBonus(scored, FOURS, joker)).toBe(50);
    expect(extraKniffelBonus(sheet({ kniffel: 0 }), FOURS, joker)).toBe(0);
    expect(extraKniffelBonus(sheet({}), FOURS, joker)).toBe(0);
  });

  it('bucht den Bonus beim Eintragen', () => {
    const state = game(1, { dice: FOURS, rolls: 1, sheets: [scored] }, joker);
    const result = applyAction(state, { type: 'score', category: 'fours' }, createRng(1));
    expect(result.state.sheets[0]?.extraBonus).toBe(50);
  });
});

describe('Schalter Joker', () => {
  it('verlangt zuerst das passende obere Feld', () => {
    expect(categories()).toEqual(['fours']);
  });

  it('erlaubt sonst jedes untere Feld mit voller Punktzahl', () => {
    const entries = possibleEntries(sheet({ kniffel: 0, fours: 8 }), FOURS, joker);
    expect(entries.find((e) => e.category === 'fullHouse')?.points).toBe(25);
    expect(entries.find((e) => e.category === 'largeStraight')?.points).toBe(40);
    expect(entries.map((e) => e.category)).not.toContain('ones');
  });

  it('lässt oben streichen, wenn unten alles belegt ist', () => {
    const full = sheet({
      fours: 8,
      threeOfAKind: 0,
      fourOfAKind: 0,
      fullHouse: 0,
      smallStraight: 0,
      largeStraight: 0,
      kniffel: 0,
      chance: 0,
    });
    expect(categories(full)).toEqual(['ones', 'twos', 'threes', 'fives', 'sixes']);
  });

  it('greift nicht beim ersten Kniffel', () => {
    expect(categories(sheet({}))).toHaveLength(13);
  });
});
