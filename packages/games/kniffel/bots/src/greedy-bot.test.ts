import { createRng } from '@spieltisch/core';
import { startGame } from '@kniffel/engine';
import { describe, expect, it } from 'vitest';
import { greedyBot } from './greedy-bot.ts';
import { decide, hold, rolled, score } from './test-support.ts';

describe('gierig', () => {
  it('würfelt zu Beginn alles', () => {
    expect(decide(greedyBot, startGame({ playerCount: 1 }, createRng(1)))).toEqual(hold('.....'));
  });

  it('hält die häufigste Augenzahl, bei Gleichstand die höhere', () => {
    expect(decide(greedyBot, rolled([2, 5, 2, 6, 2]))).toEqual(hold('x.x.x'));
    expect(decide(greedyBot, rolled([2, 5, 2, 5, 1]))).toEqual(hold('.x.x.'));
  });

  it('trägt nach dem dritten Wurf die höchsten Punkte ein', () => {
    expect(decide(greedyBot, rolled([2, 3, 4, 5, 6], 3))).toEqual(score('largeStraight'));
  });

  it('trägt einen Kniffel sofort ein', () => {
    expect(decide(greedyBot, rolled([4, 4, 4, 4, 4]))).toEqual(score('kniffel'));
  });
});
