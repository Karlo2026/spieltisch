import { describe, expect, it } from 'vitest';
import { playMatch } from './game.ts';
import { createRng } from './rng.ts';
import { testGame, type TestEvent } from './test-game.ts';

const seatsOf = (count: number, greed: number) =>
  Array.from({ length: count }, () =>
    testGame.botSeat({ id: 'x', profile: { id: 'x', greed } }, null),
  );

describe('playMatch', () => {
  it('spielt ein Spiel ohne Sonderfälle bis zum Ende', () => {
    const rng = createRng(1);
    const start = testGame.start({ playerCount: 3, first: testGame.chooseFirst(3, rng) }, rng);
    const end = playMatch(testGame, start, seatsOf(3, 0.5), rng);
    expect(testGame.isOver(end)).toBe(true);
    const score = testGame.score(end, rng);
    expect([...score.ranking].sort()).toEqual([0, 1, 2]);
    expect(score.placementPoints.reduce((a, b) => a + b, 0)).toBe(0);
  });

  it('meldet jedes Ereignis genau einmal und ist mit gleichem Seed gleich', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      const events: TestEvent[] = [];
      const start = testGame.start({ playerCount: 2, first: 0 }, rng);
      const end = playMatch(testGame, start, seatsOf(2, 0.5), rng, (list) => {
        events.push(...list);
      });
      return { events, end };
    };
    const a = run(7);
    expect(a.events.reduce((sum, e) => sum + e.n, 0)).toBe(a.end.taken.reduce((x, y) => x + y, 0));
    expect(run(7)).toEqual(a);
  });

  it('lässt jeden Bot beobachten, in Platzreihenfolge, und bricht bei `stalled` ab', () => {
    const rng = createRng(2);
    const order: number[] = [];
    const seats = [0, 1].map((index) => ({
      ...testGame.botSeat({ id: 'x', profile: null }, null),
      observe: () => {
        order.push(index);
      },
    }));
    const stalled = { ...testGame, stalled: (state: { pile: number }) => state.pile < 8 };
    const end = playMatch(stalled, testGame.start({ playerCount: 2, first: 0 }, rng), seats, rng);
    expect(end.pile).toBeLessThan(8);
    expect(order.slice(0, 4)).toEqual([0, 1, 0, 1]);
  });

  it('prüft Aktionen aus unbekannten Daten', () => {
    expect(testGame.parseAction({ type: 'take', n: 2 })).toEqual({ type: 'take', n: 2 });
    expect(testGame.parseAction({ type: 'take', n: 3 })).toBeNull();
    expect(testGame.parseAction('x')).toBeNull();
  });
});
