import {
  FULL_HOUSE_POINTS,
  KNIFFEL_POINTS,
  LARGE_STRAIGHT_POINTS,
  SMALL_STRAIGHT_POINTS,
  UPPER_CATEGORIES,
  type Category,
} from './categories.ts';
import { DICE_COUNT, faceCounts, type Dice } from './dice.ts';
import type { RuleOptions } from './rules.ts';

export function isKniffel(dice: Dice): boolean {
  return faceCounts(dice).includes(DICE_COUNT);
}

/** Länge der längsten Folge aufeinanderfolgender Augenzahlen. */
function longestRun(counts: readonly number[]): number {
  let run = 0;
  let best = 0;
  for (const count of counts) {
    run = count > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/**
 * Punkte eines Wurfs in einem Feld; 0 heißt, das Feld würde gestrichen.
 * `asJoker`: Full House und Straßen zählen ohne passendes Muster voll.
 */
export function categoryPoints(
  category: Category,
  dice: Dice,
  rules: RuleOptions,
  asJoker = false,
): number {
  const counts = faceCounts(dice);
  const sum = dice.reduce((total, die) => total + die, 0);
  const most = Math.max(...counts);

  switch (category) {
    case 'threeOfAKind':
      return most >= 3 ? sum : 0;
    case 'fourOfAKind':
      return most >= 4 ? sum : 0;
    case 'fullHouse': {
      const threeAndTwo = counts.includes(3) && counts.includes(2);
      const kniffel = rules.kniffelIsFullHouse && most === DICE_COUNT;
      return asJoker || threeAndTwo || kniffel ? FULL_HOUSE_POINTS : 0;
    }
    case 'smallStraight':
      return asJoker || longestRun(counts) >= 4 ? SMALL_STRAIGHT_POINTS : 0;
    case 'largeStraight':
      return asJoker || longestRun(counts) >= 5 ? LARGE_STRAIGHT_POINTS : 0;
    case 'kniffel':
      return most === DICE_COUNT ? KNIFFEL_POINTS : 0;
    case 'chance':
      return sum;
    default: {
      const face = UPPER_CATEGORIES.indexOf(category) + 1;
      return face * (counts[face - 1] ?? 0);
    }
  }
}
