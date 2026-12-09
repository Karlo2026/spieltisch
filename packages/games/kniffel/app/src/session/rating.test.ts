import type { Level } from '@kniffel/bots';
import type { GameScore } from '@kniffel/engine';
import { describe, expect, it } from 'vitest';
import {
  chooseOpponent,
  expectedPlacementPoints,
  initialRating,
  nearestLevel,
  parseRating,
  updateRating,
  winProbability,
} from './rating.ts';
import { createMatch } from './match.ts';
import { createRng } from '@spieltisch/core';

const score = (places: number[]): GameScore => ({
  totals: places.map(() => 0),
  ranking: places.map((_, i) => i),
  places,
  placementPoints: places.map(() => 0),
});
const profile = (id: string, rating: number | null) =>
  ({
    id,
    name: id,
    type: 'optimal',
    mistakeRate: 0,
    temperature: 0,
    preferences: {},
    rating,
  }) as const;
const ladder = [1180, 1257, 1338, 1412, 1488, 1560, 1626, 1682, 1717, 1741].map((r, i) =>
  profile(`leiter-${String(i + 1)}`, r),
);
const levels: Level[] = [
  { key: 'anfaenger', label: 'Anfänger', profile: ladder[0] ?? profile('x', 1) },
  { key: 'mittel', label: 'Mittel', profile: ladder[3] ?? profile('x', 1) },
  { key: 'stark', label: 'Stark', profile: ladder[6] ?? profile('x', 1) },
];

describe('Wertung', () => {
  it('rechnet 400 Punkte Abstand als 10:1', () => {
    expect(winProbability(1500, 1500)).toBe(0.5);
    expect(winProbability(1900, 1500)).toBeCloseTo(10 / 11);
  });

  it('gibt bei Sieg gegen Gleichstarke in den ersten Partien 40, danach 20 Punkte', () => {
    const won = score([1, 2]);
    expect(updateRating({ rating: 1500, games: 0 }, won, 1500).rating).toBe(1540);
    expect(updateRating({ rating: 1500, games: 10 }, won, 1500).rating).toBe(1520);
    expect(updateRating({ rating: 1500, games: 10 }, score([2, 1]), 1500).rating).toBe(1480);
  });

  it('verteilt den Faktor auf die Gegner und zählt geteilte Plätze halb', () => {
    const all = updateRating({ rating: 1500, games: 10 }, score([1, 2, 2, 2]), 1500);
    expect(all.rating).toBeCloseTo(1520);
    const tied = updateRating({ rating: 1500, games: 10 }, score([1, 1]), 1500);
    expect(tied.rating).toBe(1500);
    expect(all.games).toBe(11);
  });

  it('startet bei „Mittel“', () => {
    expect(initialRating(levels)).toEqual({ rating: 1412, games: 0 });
    expect(parseRating({ rating: 1500, games: 3 })).toEqual({ rating: 1500, games: 3 });
    expect(parseRating({ rating: 'x' })).toBeNull();
  });

  it('zeigt die nächstliegende Stufe', () => {
    expect(nearestLevel(levels, 1600)?.key).toBe('stark');
    expect(nearestLevel(levels, 1000)?.key).toBe('anfaenger');
  });
});

describe('Dynamischer Modus', () => {
  it('erwartet gegen gleich Starke 0 Platzierungspunkte, egal wie viele Spieler', () => {
    for (const players of [2, 3, 4, 5, 6]) {
      expect(expectedPlacementPoints(1500, 1500, players)).toBeCloseTo(0);
    }
    expect(expectedPlacementPoints(1700, 1500, 4)).toBeGreaterThan(0.5);
  });

  it('wählt die Sprosse mit der Erwartung am nächsten an 0', () => {
    for (const rating of [1100, 1300, 1450, 1600, 1700, 2000]) {
      for (const players of [2, 4, 6]) {
        const chosen = chooseOpponent(ladder, rating, players);
        const gap = (r: number | null) =>
          Math.abs(expectedPlacementPoints(rating, r ?? 0, players));
        expect(ladder.every((p) => gap(chosen.rating) <= gap(p.rating))).toBe(true);
      }
    }
  });

  it('folgt der Stärke und bleibt an den Rändern der Leiter', () => {
    expect(chooseOpponent(ladder, 1412, 4).id).toBe('leiter-4');
    expect(chooseOpponent(ladder, 1000, 4).id).toBe('leiter-1');
    expect(chooseOpponent(ladder, 2200, 4).id).toBe('leiter-10');
    expect(() => chooseOpponent([], 1500, 4)).toThrow();
  });

  it('merkt sich die Stufe „dynamisch“ in der Sitzung', () => {
    const match = createMatch('dynamisch', profile('p', 1500), 2, createRng(1));
    expect(match.level).toBe('dynamisch');
  });
});
