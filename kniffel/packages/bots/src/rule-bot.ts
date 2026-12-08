import type { Category } from '@kniffel/engine';
import { pickRandom, type Bot } from './bot.ts';
import { entryValue } from './rule-entry.ts';
import { chooseHeld } from './rule-hold.ts';
import type { RuleParams } from './rule-params.ts';
import { bestEntry, turnOf, type Turn } from './turn-view.ts';

/** Fertige Kombinationen, an denen es nichts mehr zu verbessern gibt. */
const FINISHED: readonly Category[] = ['kniffel', 'largeStraight', 'fullHouse'];

function decide(turn: Turn, params: RuleParams) {
  const value = (entry: Turn['entries'][number]) => entryValue(entry, params);
  const done = turn.entries.some((e) => e.points > 0 && FINISHED.includes(e.category));
  if (turn.mayRoll && !done) {
    const held = chooseHeld(turn.dice, turn.sheet, params);
    if (held.includes(false)) {
      return { type: 'roll', held } as const;
    }
  }
  return { type: 'score', category: bestEntry(turn.entries, value).category } as const;
}

/** Einstellbare Heuristik. Mit `mistakeRate` zieht er manchmal zufällig. */
export function createRuleBot(params: RuleParams, mistakeRate = 0): Bot {
  return {
    chooseAction(view, legal, rng) {
      const turn = turnOf(view);
      if (turn === null || (mistakeRate > 0 && rng.next() < mistakeRate)) {
        return pickRandom(legal, rng);
      }
      return decide(turn, params);
    },
  };
}
