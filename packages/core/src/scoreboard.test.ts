import { describe, expect, it } from 'vitest';
import { createRng } from './rng.ts';
import { chooseFirst, newScoreboard, recordScore } from './scoreboard.ts';

describe('Sitzung', () => {
  it('bestimmt den ersten Anfang zufällig', () => {
    const rng = createRng(1);
    const firsts = new Set(Array.from({ length: 200 }, () => chooseFirst(5, rng)));
    expect(firsts).toEqual(new Set([0, 1, 2, 3, 4]));
  });

  it('führt den Spielstand: Summen, Nummer und Anfang im Uhrzeigersinn', () => {
    const board = newScoreboard(3, createRng(2));
    expect(board.totals).toEqual([0, 0, 0]);
    expect(board.round).toBe(1);
    const next = recordScore(board, [2, 0, -2]);
    expect(next).toEqual({ totals: [2, 0, -2], round: 2, first: (board.first + 1) % 3 });
    expect(recordScore(next, [-2, 2, 0]).totals).toEqual([0, 2, -2]);
  });

  it('lässt den Anfang nach dem letzten Platz wieder bei 0 beginnen', () => {
    const board = { totals: [0, 0, 0, 0], round: 5, first: 3 };
    expect(recordScore(board, [0, 0, 0, 0]).first).toBe(0);
  });
});
