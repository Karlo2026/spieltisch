import { describe, expect, it } from 'vitest';
import { GAMES } from './games.ts';

describe('Spieleauswahl', () => {
  it('hat je Spiel eine eigene Kennung, einen Namen und einen Lader', () => {
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
    for (const game of GAMES) {
      expect(game.name).not.toBe('');
      expect(game.tagline).not.toBe('');
      expect(typeof game.load).toBe('function');
    }
  });

  it('kennt Blanko und Kniffel, wie das Labor', () => {
    expect(GAMES.map((g) => g.id)).toEqual(['blanko', 'kniffel']);
  });
});
