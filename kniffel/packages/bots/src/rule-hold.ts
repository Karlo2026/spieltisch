import { faceCounts, UPPER_CATEGORIES, type Dice, type Held, type Sheet } from '@kniffel/engine';
import type { RuleParams } from './rule-params.ts';

/** Die längste Folge als Augenzahlen, bei gleicher Länge die höhere. */
function longestRun(dice: Dice): readonly number[] {
  const counts = faceCounts(dice);
  let best: number[] = [];
  let run: number[] = [];
  counts.forEach((count, i) => {
    run = count > 0 ? [...run, i + 1] : [];
    if (run.length >= best.length) best = run;
  });
  return best;
}

/** Hält je einen Würfel jeder Augenzahl der Folge. */
function holdRun(dice: Dice, run: readonly number[]): Held {
  return dice.map((die, i) => run.includes(die) && dice.indexOf(die) === i);
}

/** Welche Augenzahl sich am meisten zu sammeln lohnt. */
function bestFace(dice: Dice, sheet: Sheet, params: RuleParams): number {
  const counts = faceCounts(dice);
  const value = (face: number): number => {
    const count = counts[face - 1] ?? 0;
    const upper = UPPER_CATEGORIES[face - 1];
    const upperOpen = upper !== undefined && sheet.scores[upper] === null;
    return count * 10 + face * (1 + (upperOpen ? params.bonusWeight : 0));
  };
  return [2, 3, 4, 5, 6].reduce((best, face) => (value(face) > value(best) ? face : best), 1);
}

export function chooseHeld(dice: Dice, sheet: Sheet, params: RuleParams): Held {
  const counts = faceCounts(dice);
  const most = Math.max(...counts);
  const run = longestRun(dice);

  const { smallStraight, largeStraight } = sheet.scores;
  const openStraights = Number(smallStraight === null) + Number(largeStraight === null);
  // Vier in Folge schlagen jedes Paar; drei in Folge nur, wenn die Jagdlust reicht.
  const runWorth = run.length >= 4 ? 4 : run.length === 3 ? 2 : 0;
  // Wer den Kniffel jagt, trennt sich ungern von einem Paar.
  const pull = most + (sheet.scores.kniffel === null && most >= 2 ? params.kniffelHunt : 0);
  if (openStraights > 0 && most < 3 && runWorth * params.straightHunt * openStraights >= pull) {
    return holdRun(dice, run);
  }

  // Zwei Paare für das Full House.
  if (sheet.scores.fullHouse === null && counts.filter((c) => c === 2).length === 2) {
    return dice.map((die) => counts[die - 1] === 2);
  }

  const face = bestFace(dice, sheet, params);
  return dice.map((die) => die === face);
}
