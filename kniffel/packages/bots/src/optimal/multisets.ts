import { DICE_COUNT, FACES, type Dice } from '@kniffel/engine';

/**
 * Alle Haltemöglichkeiten als Mengen ohne Reihenfolge: 0 bis 5 Würfel, 462 Stück. Sie sind nach
 * Größe nummeriert; die letzten 252 sind die vollen Würfe.
 */
function build(): number[][] {
  const bySize: number[][] = [[]];
  let last: number[][] = [[]];
  for (let size = 1; size <= DICE_COUNT; size++) {
    last = last.flatMap((set) =>
      Array.from({ length: FACES }, (_, i) => i + 1)
        .filter((face) => face >= (set.at(-1) ?? 1))
        .map((face) => [...set, face]),
    );
    bySize.push(...last);
  }
  return bySize;
}

/** Sortierte Augenzahlen je Menge. */
export const SETS: readonly Dice[] = build();
export const SET_COUNT = SETS.length;
export const ROLL_COUNT = 252;
export const FIRST_ROLL = SET_COUNT - ROLL_COUNT;

const keyOf = (dice: Dice): string => [...dice].sort((a, b) => a - b).join('');
const IDS = new Map(SETS.map((set, id) => [keyOf(set), id]));

export function setId(dice: Dice): number {
  const id = IDS.get(keyOf(dice));
  if (id === undefined) throw new Error(`Keine Würfelmenge: ${dice.join(',')}`);
  return id;
}

/** `PLUS[id * 6 + f]`: Menge mit einem zusätzlichen Würfel der Augenzahl f+1. */
export const PLUS = new Int16Array(FIRST_ROLL * FACES);
for (let id = 0; id < FIRST_ROLL; id++) {
  for (let face = 1; face <= FACES; face++) {
    PLUS[id * FACES + face - 1] = setId([...(SETS[id] ?? []), face]);
  }
}

/** Je Menge die Mengen mit einem Würfel weniger. */
export const SMALLER: readonly Int16Array[] = SETS.map((set) =>
  Int16Array.from(new Set(set.map((_, i) => setId(set.filter((__, j) => j !== i))))),
);
