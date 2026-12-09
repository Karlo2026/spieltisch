import type { RuleOptions } from '@kniffel/engine';
import { FULL_MASK, pointsTable, stateCount, stateIndex, UPPER_COUNT } from './states.ts';
import { createTurnSolver } from './turn-values.ts';

/** Welche oberen Summen mit den belegten oberen Feldern überhaupt vorkommen. */
function reachableUppers(cap: number): number[][] {
  return Array.from({ length: 2 ** UPPER_COUNT }, (_, upperMask) => {
    let sums = new Set([0]);
    for (let face = 1; face <= UPPER_COUNT; face++) {
      if (!(upperMask & (1 << (face - 1)))) continue;
      const next = new Set<number>();
      for (const sum of sums) {
        for (let n = 0; n <= 5; n++) next.add(Math.min(cap, sum + n * face));
      }
      sums = next;
    }
    return [...sums];
  });
}

/**
 * Dynamische Programmierung rückwärts über alle Zustände. Ein Zustand mit mehr belegten Feldern
 * hat immer eine größere Maske, deshalb genügt das Abzählen von oben nach unten.
 */
export function solveValues(rules: RuleOptions): Float64Array {
  const values = new Float64Array(stateCount(rules));
  const solver = createTurnSolver(pointsTable(rules), rules);
  const uppers = reachableUppers(rules.upperBonusThreshold);
  const valueOf = (index: number): number => values[index] ?? 0;
  for (let mask = FULL_MASK - 1; mask >= 0; mask--) {
    for (const upper of uppers[mask & (2 ** UPPER_COUNT - 1)] ?? []) {
      values[stateIndex(mask, upper, rules)] = solver.solve(mask, upper, valueOf);
    }
  }
  return values;
}
