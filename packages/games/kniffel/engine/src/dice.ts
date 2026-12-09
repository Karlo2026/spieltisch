import type { Rng } from '@spieltisch/core';

export const DICE_COUNT = 5;
export const FACES = 6;
export const ROLLS_PER_TURN = 3;

/** Fünf Augenzahlen von 1 bis 6; die Position eines Würfels bleibt über die Würfe gleich. */
export type Dice = readonly number[];
/** Je Würfel: bleibt er beim nächsten Wurf liegen? */
export type Held = readonly boolean[];

/** Wirft alle nicht gehaltenen Würfel neu. Ohne vorherigen Wurf fallen alle neu. */
export function rollDice(previous: Dice | null, held: Held, rng: Rng): Dice {
  return Array.from({ length: DICE_COUNT }, (_, i) => {
    const kept = held[i] === true ? previous?.[i] : undefined;
    return kept ?? rng.nextInt(FACES) + 1;
  });
}

/** Häufigkeit je Augenzahl; Index 0 steht für die Eins. */
export function faceCounts(dice: Dice): readonly number[] {
  const counts = new Array<number>(FACES).fill(0);
  for (const die of dice) {
    counts[die - 1] = (counts[die - 1] ?? 0) + 1;
  }
  return counts;
}
