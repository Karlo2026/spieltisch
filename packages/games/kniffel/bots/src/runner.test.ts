import { createRng } from '@spieltisch/core';
import { scoreGame, sheetTotals, startGame } from '@kniffel/engine';
import { describe, expect, it } from 'vitest';
import type { Bot } from './bot.ts';
import { greedyBot } from './greedy-bot.ts';
import { randomBot } from './random-bot.ts';
import { createRuleBot } from './rule-bot.ts';
import { playGame } from './runner.ts';
import { PARAMS } from './test-support.ts';

const rule = createRuleBot(PARAMS);

function average(bot: Bot, games = 300): number {
  const rng = createRng(7);
  let sum = 0;
  for (let i = 0; i < games; i++) {
    const end = playGame(startGame({ playerCount: 1 }, rng), [bot], rng);
    sum += end.sheets.reduce((total, s) => total + sheetTotals(s, end.rules).total, 0);
  }
  return sum / games;
}

describe('playGame', () => {
  const bots = [randomBot, greedyBot, rule, rule, greedyBot, randomBot];
  const play = (seed: number) => {
    const rng = createRng(seed);
    return playGame(startGame({ playerCount: 6 }, rng), bots, rng);
  };

  it('spielt eine Partie zu Ende', () => {
    expect(scoreGame(play(1)).totals).toHaveLength(6);
  });

  it('ist bei gleichem Seed identisch', () => {
    expect(play(9)).toEqual(play(9));
  });

  it('meldet fehlende Bots', () => {
    const rng = createRng(1);
    expect(() => playGame(startGame({ playerCount: 2 }, rng), [], rng)).toThrow();
  });

  it('zeigt die erwartete Rangfolge: RuleBot vor gierig vor Zufall', () => {
    const [random, greedy, ruled] = [average(randomBot), average(greedyBot), average(rule)];
    expect(random).toBeLessThan(70);
    expect(greedy).toBeGreaterThan(120);
    expect(ruled).toBeGreaterThan(greedy + 40);
  });
});
