import { describe, expect, it } from 'vitest';
import { fitElo, pairwiseWins } from './elo.ts';

/** Partie mit zwei Plätzen, in der `winner` (Teilnehmer-Index) vorne liegt. */
const duel = (winner: number, loser: number): readonly number[] => [winner, loser];

describe('pairwiseWins', () => {
  it('zählt jeden Platz als Sieg über alle schlechter platzierten', () => {
    expect(pairwiseWins([[0, 2, 1]], 3)).toEqual([
      [0, 1, 1],
      [0, 0, 0],
      [0, 1, 0],
    ]);
  });

  it('ignoriert Vergleiche eines Profils mit sich selbst', () => {
    expect(pairwiseWins([duel(0, 0)], 1)).toEqual([[0]]);
  });
});

describe('fitElo', () => {
  it('gibt gleich starken Teilnehmern 1500', () => {
    const ratings = fitElo([
      [0, 50],
      [50, 0],
    ]);
    expect(ratings[0]).toBeCloseTo(1500, 6);
    expect(ratings[1]).toBeCloseTo(1500, 6);
  });

  it('entspricht bei 10:1 im Zweikampf etwa 400 Punkten Abstand', () => {
    const [a = 0, b = 0] = fitElo([
      [0, 1000],
      [100, 0],
    ]);
    expect(a - b).toBeGreaterThan(395);
    expect(a - b).toBeLessThan(405);
  });

  it('ordnet eine klare Rangfolge richtig ein', () => {
    const games = [
      ...Array.from({ length: 30 }, () => duel(0, 1)),
      ...Array.from({ length: 30 }, () => duel(1, 2)),
      ...Array.from({ length: 30 }, () => duel(0, 2)),
      ...Array.from({ length: 5 }, () => duel(2, 0)),
    ];
    const [a = 0, b = 0, c = 0] = fitElo(pairwiseWins(games, 3));
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });

  it('hängt nicht von der Reihenfolge der Runden ab', () => {
    const games = [duel(0, 1), duel(0, 1), duel(1, 0), duel(1, 2), duel(2, 0)];
    expect(fitElo(pairwiseWins(games, 3))).toEqual(fitElo(pairwiseWins([...games].reverse(), 3)));
  });

  it('bleibt endlich, auch wenn jemand nie verliert', () => {
    const ratings = fitElo(
      pairwiseWins(
        Array.from({ length: 20 }, () => duel(0, 1)),
        2,
      ),
    );
    expect(ratings.every(Number.isFinite)).toBe(true);
  });
});
