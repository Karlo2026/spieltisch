import { describe, expect, it } from 'vitest';
import { placementPointsByPlace } from './placement.ts';
import {
  chooseRung,
  expectedPlacementPoints,
  nearestRated,
  updateRating,
  winProbability,
} from './rating.ts';

const rated = (rating: number | null) => ({ rating });

describe('placementPointsByPlace', () => {
  it.each([
    [1, [0]],
    [2, [2, -2]],
    [3, [2, 0, -2]],
    [4, [2, 1, -1, -2]],
    [5, [2, 1, 0, -1, -2]],
    [6, [2, 1, 0, 0, -1, -2]],
  ])('ergibt bei %i Spielern %j mit Summe 0', (count, expected) => {
    expect(placementPointsByPlace(count)).toEqual(expected);
    expect(expected.reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe('winProbability', () => {
  it('ist bei gleicher Wertung 50 % und bei 400 Punkten Abstand 10:1', () => {
    expect(winProbability(1500, 1500)).toBeCloseTo(0.5, 10);
    expect(winProbability(1900, 1500)).toBeCloseTo(10 / 11, 10);
  });
});

describe('updateRating', () => {
  it('belohnt einen Sieg, bestraft eine Niederlage und zählt die Spiele', () => {
    const start = { rating: 1500, played: 20 };
    expect(updateRating(start, [1, 2], 0, 1500)).toEqual({ rating: 1520, played: 21 });
    expect(updateRating(start, [2, 1], 0, 1500)).toEqual({ rating: 1480, played: 21 });
  });

  it('wertet einen geteilten Platz wie ein Unentschieden', () => {
    expect(updateRating({ rating: 1500, played: 20 }, [1, 1], 0, 1500).rating).toBe(1500);
  });

  it('wirkt in den ersten zehn Partien doppelt und hängt nicht an der Spielerzahl', () => {
    const early = updateRating({ rating: 1500, played: 0 }, [1, 2], 0, 1500);
    expect(early.rating).toBe(1540);
    const six = updateRating({ rating: 1500, played: 20 }, [1, 2, 3, 4, 5, 6], 0, 1500);
    expect(six.rating).toBeCloseTo(1520, 10);
  });
});

describe('expectedPlacementPoints', () => {
  it('ist bei gleicher Wertung 0 und wächst mit der Stärke', () => {
    expect(expectedPlacementPoints(1500, 1500, 4)).toBeCloseTo(0, 10);
    expect(expectedPlacementPoints(1800, 1500, 4)).toBeGreaterThan(0);
    expect(expectedPlacementPoints(1200, 1500, 4)).toBeLessThan(0);
  });
});

describe('chooseRung', () => {
  const ladder = [rated(1200), rated(1500), rated(1800)];

  it('wählt die Sprosse mit der Wertung des Spielers', () => {
    expect(chooseRung(ladder, 1520, 4)).toBe(ladder[1]);
    expect(chooseRung(ladder, 1790, 4)).toBe(ladder[2]);
  });

  it('wirft bei leerer Leiter', () => {
    expect(() => chooseRung([], 1500, 4)).toThrow('leer');
  });
});

describe('nearestRated', () => {
  it('liefert den Eintrag mit der nächsten Wertung', () => {
    const items = [rated(1200), rated(1500), rated(1800)];
    expect(nearestRated(items, 1700, (i) => i.rating)).toBe(items[2]);
    expect(nearestRated([], 1700, (i: { rating: number }) => i.rating)).toBeUndefined();
  });
});
