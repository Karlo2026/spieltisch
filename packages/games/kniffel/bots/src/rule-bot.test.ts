import { createRng } from '@spieltisch/core';
import { legalActions } from '@kniffel/engine';
import { describe, expect, it } from 'vitest';
import { createRuleBot } from './rule-bot.ts';
import { decide, hold, PARAMS, rolled, score } from './test-support.ts';

const bot = createRuleBot(PARAMS);

describe('RuleBot: Halten', () => {
  it('hält vier in Folge für die Straße', () => {
    expect(decide(bot, rolled([2, 3, 3, 4, 5], 1, { fullHouse: 0 }))).toEqual(hold('xx.xx'));
  });

  it('ignoriert Straßen, wenn die Jagdlust 0 ist', () => {
    const patient = createRuleBot({ ...PARAMS, straightHunt: 0 });
    expect(decide(patient, rolled([2, 3, 6, 4, 1]))).toEqual(hold('..x..'));
  });

  it('hält zwei Paare, solange das Full House frei ist', () => {
    expect(decide(bot, rolled([2, 6, 2, 6, 1]))).toEqual(hold('xxxx.'));
    expect(decide(bot, rolled([2, 6, 2, 6, 1], 1, { fullHouse: 25 }))).toEqual(hold('.x.x.'));
  });

  it('sammelt den Drilling', () => {
    expect(decide(bot, rolled([5, 1, 5, 2, 5]))).toEqual(hold('x.x.x'));
  });
});

describe('RuleBot: Eintragen', () => {
  it('nimmt fertige Kombinationen sofort', () => {
    expect(decide(bot, rolled([2, 3, 4, 5, 6]))).toEqual(score('largeStraight'));
    expect(decide(bot, rolled([3, 3, 3, 5, 5]))).toEqual(score('fullHouse'));
  });

  it('streicht nach der eingestellten Reihenfolge', () => {
    const open = { twos: 0, threes: 0, fours: 0, fives: 0, sixes: 0, chance: 20 };
    const full = { ...open, threeOfAKind: 0, fullHouse: 0, smallStraight: 0, largeStraight: 0 };
    // Frei sind nur noch Einser, Viererpasch und Kniffel; nichts davon passt.
    const state = rolled([2, 3, 4, 6, 6], 3, full);
    expect(decide(bot, state)).toEqual(score('ones'));
    const other = createRuleBot({ ...PARAMS, strikeOrder: [...PARAMS.strikeOrder].reverse() });
    expect(decide(other, state)).toEqual(score('kniffel'));
  });

  it('bevorzugt mit Bonusgewicht den guten oberen Eintrag', () => {
    const state = rolled([6, 6, 6, 6, 1], 3, { fourOfAKind: 0 });
    expect(decide(bot, state)).toEqual(score('sixes'));
  });
});

describe('RuleBot: Fehlgriffe', () => {
  it('zieht mit mistakeRate 1 zufällig, aber erlaubt', () => {
    const state = rolled([6, 6, 6, 6, 6]);
    const clumsy = createRuleBot(PARAMS, 1);
    const rng = createRng(3);
    const chosen = new Set(
      Array.from({ length: 50 }, () => clumsy.chooseAction(state, legalActions(state), rng)),
    );
    expect(chosen.size).toBeGreaterThan(10);
    for (const action of chosen) expect(legalActions(state)).toContainEqual(action);
  });
});
