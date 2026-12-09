import { describe, expect, it } from 'vitest';
import { createRng } from './rng.ts';
import { placementPointsByPlace, scoreGame } from './scoring.ts';
import { newScoreboard, recordGame } from './session.ts';
import { game, rulesWith, sheet } from './test-support.ts';

const over = (chances: number[], ties: 'share' | 'lot' = 'share') =>
  game(
    chances.length,
    { phase: { kind: 'gameOver' }, sheets: chances.map((chance) => sheet({ chance })) },
    rulesWith({ ties }),
  );

describe('Platzierungspunkte', () => {
  it('folgen Blanko; allein am Tisch gibt es 0', () => {
    expect([1, 2, 3, 4, 5, 6].map(placementPointsByPlace)).toEqual([
      [0],
      [2, -2],
      [2, 0, -2],
      [2, 1, -1, -2],
      [2, 1, 0, -1, -2],
      [2, 1, 0, 0, -1, -2],
    ]);
  });

  it('gehen nach der Endsumme', () => {
    expect(scoreGame(over([10, 30, 20, 5]))).toEqual({
      totals: [10, 30, 20, 5],
      ranking: [1, 2, 0, 3],
      places: [3, 1, 2, 4],
      placementPoints: [-1, 2, 1, -2],
    });
  });

  it('werden bei geteiltem Platz gemittelt', () => {
    const score = scoreGame(over([30, 30, 20, 20]));
    expect(score.places).toEqual([1, 1, 3, 3]);
    expect(score.placementPoints).toEqual([1.5, 1.5, -1.5, -1.5]);
  });

  it('entscheidet beim Schalter „Los“ den Gleichstand zufällig, aber reproduzierbar', () => {
    const winners = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const score = scoreGame(over([30, 30], 'lot'), createRng(seed));
      expect(score).toEqual(scoreGame(over([30, 30], 'lot'), createRng(seed)));
      expect([...score.placementPoints].sort()).toEqual([-2, 2]);
      winners.add(score.ranking[0] ?? -1);
    }
    expect(winners).toEqual(new Set([0, 1]));
    expect(() => scoreGame(over([30, 30], 'lot'))).toThrow();
  });

  it('gibt es erst nach dem Ende', () => {
    expect(() => scoreGame(game(2))).toThrow();
  });
});

describe('Sitzung', () => {
  it('summiert Punkte und lässt den Anfang wandern (A5)', () => {
    const board = newScoreboard(3, createRng(3));
    const next = recordGame(board, [2, 0, -2]);
    expect(next).toEqual({ totals: [2, 0, -2], game: 2, starter: (board.starter + 1) % 3 });
  });
});
