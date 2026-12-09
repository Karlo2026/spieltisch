import type { RuleParams } from '@kniffel/bots';
import type { Rng } from '@spieltisch/core';

/** Suchbereich je Zahlenparameter des RuleBot. */
const RANGES = {
  bonusWeight: { min: 0, max: 4 },
  reserveWeight: { min: 0, max: 2 },
  straightHunt: { min: 0, max: 2 },
  kniffelHunt: { min: 0, max: 5 },
  strikeCost: { min: 0, max: 30 },
} as const;

/** Mutationen sind klein und betreffen nur einen Teil der Parameter. */
const MUTATION_SCALE = 0.08;
const MUTATION_PROBABILITY = 1 / 3;

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Standardnormalverteilte Zufallszahl (Box-Muller). */
function gaussian(rng: Rng): number {
  const u = 1 - rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng.next());
}

/** Kleine zufällige Verschiebung: einige Zahlen, dazu manchmal zwei Plätze der Streichfolge. */
export function mutateParams(params: RuleParams, rng: Rng): RuleParams {
  const next = { ...params };
  for (const key of Object.keys(RANGES) as (keyof typeof RANGES)[]) {
    const { min, max } = RANGES[key];
    if (rng.next() < MUTATION_PROBABILITY) {
      const moved = params[key] + gaussian(rng) * MUTATION_SCALE * (max - min);
      next[key] = round2(Math.min(max, Math.max(min, moved)));
    }
  }
  const order = [...params.strikeOrder];
  if (rng.next() < MUTATION_PROBABILITY) {
    const i = rng.nextInt(order.length);
    const j = rng.nextInt(order.length);
    const a = order[i];
    const b = order[j];
    if (a !== undefined && b !== undefined) {
      order[i] = b;
      order[j] = a;
    }
  }
  return { ...next, strikeOrder: order };
}
