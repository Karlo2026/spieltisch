import { UPPER_CATEGORIES, type Category, type Entry } from '@kniffel/engine';
import type { RuleParams } from './rule-params.ts';

/** Üblicher Ertrag je Feld bei gutem Spiel, grob gerundet. */
const PAR: Readonly<Record<Category, number>> = {
  ones: 2,
  twos: 5,
  threes: 8,
  fours: 12,
  fives: 15,
  sixes: 18,
  threeOfAKind: 22,
  fourOfAKind: 14,
  fullHouse: 20,
  smallStraight: 28,
  largeStraight: 30,
  kniffel: 15,
  chance: 23,
};

/** Wie gern der RuleBot diesen Eintrag jetzt macht. */
export function entryValue({ category, points }: Entry, params: RuleParams): number {
  if (points === 0) {
    return -(params.strikeCost + params.strikeOrder.indexOf(category));
  }
  const face = (UPPER_CATEGORIES as readonly Category[]).indexOf(category) + 1;
  const bonus = face > 0 ? params.bonusWeight * (points - 3 * face) : 0;
  return points + bonus - params.reserveWeight * PAR[category];
}
