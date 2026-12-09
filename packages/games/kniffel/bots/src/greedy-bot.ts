import type { Bot } from './bot.ts';
import { bestEntry, mostFrequentFace, turnOf } from './turn-view.ts';

/** Hält die häufigste Augenzahl und trägt ein, was jetzt die meisten Punkte bringt. */
export const greedyBot: Bot = {
  chooseAction(view, legal) {
    const turn = turnOf(view);
    if (turn === null) {
      const [first] = legal;
      if (first === undefined) throw new Error('Keine Aktion möglich');
      return first;
    }
    const face = mostFrequentFace(turn.dice);
    const held = turn.dice.map((die) => die === face);
    // Bei fünf gleichen gibt es nichts mehr neu zu würfeln.
    if (turn.mayRoll && held.includes(false)) {
      return { type: 'roll', held };
    }
    return { type: 'score', category: bestEntry(turn.entries, (e) => e.points).category };
  },
};
