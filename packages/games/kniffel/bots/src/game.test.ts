import { sheetTotals } from '@kniffel/engine';
import { createRng, playMatch } from '@spieltisch/core';
import { describe, expect, it } from 'vitest';
import type { Bot } from './bot.ts';
import { botSeatOf, kniffelGame } from './game.ts';
import { greedyBot } from './greedy-bot.ts';
import { randomBot } from './random-bot.ts';
import { createRuleBot } from './rule-bot.ts';
import { PARAMS } from './test-support.ts';

const rule = createRuleBot(PARAMS);

/** Spielt eine Partie mit den Bots auf den Plätzen 0 bis n−1. */
function play(bots: readonly Bot[], seed: number) {
  const rng = createRng(seed);
  const start = kniffelGame.start({ playerCount: bots.length, first: 0 }, rng);
  return playMatch(kniffelGame, start, bots.map(botSeatOf), rng);
}

function average(bot: Bot, games = 300): number {
  let sum = 0;
  for (let i = 0; i < games; i++) {
    const end = play([bot], 7 + i);
    sum += end.sheets.reduce((total, s) => total + sheetTotals(s, end.rules).total, 0);
  }
  return sum / games;
}

describe('Spielmodul', () => {
  const bots = [randomBot, greedyBot, rule, rule, greedyBot, randomBot];

  it('spielt eine Partie zu Ende und wertet sie', () => {
    const end = play(bots, 1);
    expect(kniffelGame.isOver(end)).toBe(true);
    const score = kniffelGame.score(end, createRng(1));
    expect(score.totals).toHaveLength(6);
    expect(score.placementPoints.reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    expect([...score.ranking].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('ist bei gleichem Seed identisch', () => {
    expect(play(bots, 9)).toEqual(play(bots, 9));
  });

  it('meldet fehlende Bots', () => {
    const rng = createRng(1);
    const start = kniffelGame.start({ playerCount: 2, first: 0 }, rng);
    expect(() => playMatch(kniffelGame, start, [], rng)).toThrow('Kein Bot');
  });

  it('erkennt jede erlaubte Aktion wieder, auch nach dem Weg durchs Netz', () => {
    const rng = createRng(2);
    const start = kniffelGame.start({ playerCount: 2, first: 0 }, rng);
    for (const action of kniffelGame.legalActions(start)) {
      const sent: unknown = JSON.parse(JSON.stringify(action));
      expect(kniffelGame.parseAction(sent)).toEqual(action);
    }
    expect(kniffelGame.parseAction({ type: 'roll', held: [true] })).toBeNull();
    expect(kniffelGame.parseAction({ type: 'score', category: 'unfug' })).toBeNull();
    expect(kniffelGame.parseAction({ type: 'roll', held: [], extra: 1 })).toBeNull();
    expect(kniffelGame.parseAction(null)).toBeNull();
  });

  it('prüft Profile aus unbekannten Daten', () => {
    expect(kniffelGame.parseProfile({ id: 'x' })).toBeNull();
    expect(kniffelGame.builtinIds).toEqual(['zufall', 'gierig']);
  });

  it('zeigt die erwartete Rangfolge: RuleBot vor gierig vor Zufall', () => {
    const [random, greedy, ruled] = [average(randomBot), average(greedyBot), average(rule)];
    expect(random).toBeLessThan(70);
    expect(greedy).toBeGreaterThan(120);
    expect(ruled).toBeGreaterThan(greedy + 40);
  });
});
