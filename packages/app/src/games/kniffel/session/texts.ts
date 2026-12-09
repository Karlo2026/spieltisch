import type { Category, Dice, GameEvent, Held } from '@kniffel/engine';
import { HUMAN } from './match.ts';

/** Alle Texte, die sich aus dem Spielgeschehen ergeben. */
export const FIELD_NAMES: Readonly<Record<Category, string>> = {
  ones: 'Einser',
  twos: 'Zweier',
  threes: 'Dreier',
  fours: 'Vierer',
  fives: 'Fünfer',
  sixes: 'Sechser',
  threeOfAKind: 'Dreierpasch',
  fourOfAKind: 'Viererpasch',
  fullHouse: 'Full House',
  smallStraight: 'Kleine Straße',
  largeStraight: 'Große Straße',
  kniffel: 'Kniffel',
  chance: 'Chance',
};

const FACE_NAMES = [
  ['Eins', 'Einsen'],
  ['Zwei', 'Zweien'],
  ['Drei', 'Dreien'],
  ['Vier', 'Vieren'],
  ['Fünf', 'Fünfen'],
  ['Sechs', 'Sechsen'],
] as const;
const COUNTS = ['eine', 'zwei', 'drei', 'vier', 'fünf'] as const;

/** „zwei Sechsen und eine Vier“ */
export function heldText(dice: Dice, held: Held): string {
  const parts = FACE_NAMES.flatMap(([one, many], i) => {
    const count = dice.filter((die, k) => held[k] === true && die === i + 1).length;
    return count === 0 ? [] : [`${COUNTS[count - 1] ?? ''} ${count === 1 ? one : many}`];
  }).reverse();
  const last = parts.pop() ?? 'nichts';
  return parts.length === 0 ? last : `${parts.join(', ')} und ${last}`;
}

export const signed = (value: number): string => {
  const text = String(Math.round(value * 100) / 100).replace('.', ',');
  return value > 0 ? `+${text}` : text.replace('-', '−');
};

/** Statuszeile nach einem Eintrag. */
export function entryText(names: readonly string[], event: GameEvent, me = HUMAN): string | null {
  if (event.type !== 'scored' && event.type !== 'struck') return null;
  const you = event.player === me;
  const name = names[event.player] ?? '';
  const field = FIELD_NAMES[event.category];
  if (event.type === 'struck') {
    return you ? `Du streichst ${field}.` : `${name} streicht ${field}.`;
  }
  const points = String(event.points);
  return you ? `Du trägst ${field} ein: ${points}.` : `${name} trägt ${field} ein: ${points}.`;
}

export function holdText(name: string, dice: Dice, held: Held): string {
  return `${name} hält ${heldText(dice, held)}.`;
}
