import type { Category, GameState } from '@kniffel/engine';
import { pickRandom, type Bot } from './bot.ts';
import { createRater, type Rated } from './optimal/rate.ts';
import type { ValueTable } from './optimal/table.ts';

/** Womit der perfekte Spieler geschwächt wird. */
export interface Weakness {
  /** Softmax über den Erwartungsverlust in Punkten; 0 = immer das Beste. */
  readonly temperature: number;
  /** Wahrscheinlichkeit pro Entscheidung, zufällig zu ziehen. */
  readonly mistakeRate: number;
  /** Aufschlag in Punkten, mit dem er ein Feld lieber belegt. */
  readonly preferences: Readonly<Partial<Record<Category, number>>>;
}

export const PERFECT: Weakness = { temperature: 0, mistakeRate: 0, preferences: {} };

function choose(rated: readonly Rated[], weakness: Weakness, next: () => number): Rated {
  const liking = ({ action, value }: Rated): number =>
    value + (action.type === 'score' ? (weakness.preferences[action.category] ?? 0) : 0);
  const best = rated.reduce((a, b) => (liking(b) > liking(a) ? b : a));
  if (weakness.temperature <= 0) return best;
  const weights = rated.map((r) => Math.exp((liking(r) - liking(best)) / weakness.temperature));
  let draw = next() * weights.reduce((a, b) => a + b, 0);
  return rated.find((_, i) => (draw -= weights[i] ?? 0) <= 0) ?? best;
}

/** Spielt nach dem höchsten Erwartungswert der Endsumme. */
export function createOptimalBot(table: ValueTable, weakness: Weakness = PERFECT): Bot {
  let rater: { rules: GameState['rules']; rate: ReturnType<typeof createRater> } | null = null;
  return {
    chooseAction(view, legal, rng) {
      if (view.dice === null || (weakness.mistakeRate > 0 && rng.next() < weakness.mistakeRate)) {
        return pickRandom(legal, rng);
      }
      if (rater?.rules !== view.rules) {
        rater = { rules: view.rules, rate: createRater(table, view.rules) };
      }
      return choose(rater.rate(view), weakness, () => rng.next()).action;
    },
  };
}
