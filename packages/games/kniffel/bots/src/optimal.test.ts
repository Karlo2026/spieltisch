import { createRng } from '@spieltisch/core';
import { legalActions, RULES } from '@kniffel/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { createOptimalBot, PERFECT } from './optimal-bot.ts';
import { FIRST_ROLL, SET_COUNT, setId } from './optimal/multisets.ts';
import { createRater } from './optimal/rate.ts';
import { solveValues } from './optimal/solve.ts';
import { stateOf } from './optimal/states.ts';
import { decodeTable, encodeValues, type ValueTable } from './optimal/table.ts';
import { botFromProfile, parseProfile } from './profile.ts';
import { decide, hold, rolled, score } from './test-support.ts';

let table: ValueTable;
beforeAll(() => {
  table = decodeTable(encodeValues(solveValues(RULES)).buffer, RULES);
}, 120_000);

describe('Zustände', () => {
  it('kennt 462 Haltemengen, davon 252 Würfe', () => {
    expect(SET_COUNT).toBe(462);
    expect(SET_COUNT - FIRST_ROLL).toBe(252);
    expect(setId([3, 1, 2])).toBe(setId([1, 2, 3]));
  });

  it('merkt sich belegte Felder und die gekappte obere Summe', () => {
    const sheet = rolled([1, 1, 1, 1, 1], 1, { ones: 3, sixes: 30, fives: 25, fours: 20 })
      .sheets[0];
    expect(sheet && stateOf(sheet, RULES)).toEqual({ mask: 0b111001, upper: 63 });
  });

  it('lehnt Regeln mit Zusatz-Kniffel ab', () => {
    expect(() => solveValues({ ...RULES, joker: true })).toThrow();
    expect(() => decodeTable(new ArrayBuffer(2), RULES)).toThrow();
  });
});

describe('OptimalBot', () => {
  it('erreicht den bekannten Erwartungswert ohne Zusatz-Kniffel', () => {
    expect(table.expected).toBeCloseTo(245.87, 1);
  });

  it('trägt einen Kniffel ein und hält gute Ansätze', () => {
    const bot = createOptimalBot(table);
    expect(decide(bot, rolled([5, 5, 5, 5, 5]))).toEqual(score('kniffel'));
    expect(decide(bot, rolled([6, 2, 6, 1, 6]))).toEqual(hold('x.x.x'));
  });

  it('bewertet jede erlaubte Entscheidung höchstens so hoch wie die gewählte', () => {
    const state = rolled([2, 3, 4, 4, 6], 2);
    const rated = createRater(table, RULES)(state);
    const chosen = decide(createOptimalBot(table), state);
    const best = Math.max(...rated.map((r) => r.value));
    expect(rated.find((r) => JSON.stringify(r.action) === JSON.stringify(chosen))?.value).toBe(
      best,
    );
    // 13 Felder und alle echten Teilmengen von {2,3,4,4,6}.
    expect(rated).toHaveLength(13 + 23);
  });

  it('lässt sich durch Temperatur, Vorlieben und Fehlgriffe schwächen', () => {
    const state = rolled([5, 5, 5, 5, 5], 3);
    const fan = createOptimalBot(table, { ...PERFECT, preferences: { chance: 100 } });
    expect(decide(fan, state)).toEqual(score('chance'));

    for (const weakness of [{ temperature: 1000 }, { mistakeRate: 1 }]) {
      const bot = createOptimalBot(table, { ...PERFECT, ...weakness });
      const rng = createRng(1);
      const chosen = Array.from({ length: 40 }, () =>
        bot.chooseAction(state, legalActions(state), rng),
      );
      expect(new Set(chosen.map((a) => JSON.stringify(a))).size).toBeGreaterThan(5);
    }
  });

  it('kommt aus einem Profil, braucht dafür aber die Tabelle', () => {
    const profile = parseProfile({
      id: 'o',
      name: 'O',
      type: 'optimal',
      mistakeRate: 0,
      temperature: 0,
      preferences: { chance: 1 },
    });
    expect(() => botFromProfile(profile)).toThrow(/solve/);
    expect(decide(botFromProfile(profile, table), rolled([5, 5, 5, 5, 5]))).toEqual(
      score('kniffel'),
    );
    expect(() => parseProfile({ ...profile, preferences: { drilling: 1 } })).toThrow(
      'profile.preferences.drilling',
    );
  });
});
