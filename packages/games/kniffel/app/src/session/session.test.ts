import type { BotProfile } from '@kniffel/bots';
import { createRng } from '@spieltisch/core';
import { legalActions, type GameState } from '@kniffel/engine';
import { describe, expect, it } from 'vitest';
import { canHold, mainButton, NOTHING, openEntries, tapDie, tapField } from './interaction.ts';
import { advance, createMatch, HUMAN, nextGame, parseMatch, type Match } from './match.ts';
import { addGame, EMPTY_STATS, parseStats } from './stats.ts';
import { load, save } from './storage.ts';
import { tempoById } from './tempo.ts';
import { entryText, heldText, signed } from './texts.ts';

const profile: BotProfile = {
  id: 'p',
  name: 'P',
  type: 'optimal',
  mistakeRate: 0,
  temperature: 0,
  preferences: {},
  rating: 1500,
};
const fresh = (bots = 1): Match => createMatch('mittel', profile, bots, createRng(1));
const mine = (changes: Partial<GameState> = {}): GameState => ({
  ...fresh().state,
  current: HUMAN,
  dice: [2, 2, 3, 4, 6],
  rolls: 1,
  ...changes,
});

function finish(match: Match): Match {
  const rng = createRng(5);
  let current = match;
  while (current.result === null) {
    const legal = legalActions(current.state);
    current = advance(current, legal[legal.length - 1] ?? { type: 'roll', held: [] }, rng).match;
  }
  return current;
}

describe('Antippen', () => {
  it('hält Würfel nur im eigenen Zug nach einem Wurf und mit Würfen übrig', () => {
    expect(tapDie(mine(), NOTHING, 1).held).toEqual([false, true, false, false, false]);
    expect(canHold(mine({ rolls: 3 }), false)).toBe(false);
    expect(canHold(mine({ dice: null, rolls: 0 }), false)).toBe(false);
    expect(canHold(mine({ current: 1 }), false)).toBe(false);
    expect(tapDie(mine({ current: 1 }), NOTHING, 1)).toBe(NOTHING);
  });

  it('reagiert während einer Animation auf nichts', () => {
    expect(canHold(mine(), true)).toBe(false);
    expect(openEntries(mine(), true)).toEqual([]);
    expect(mainButton(mine(), NOTHING, true).action).toBeNull();
  });

  it('wählt beim ersten Tipp und trägt beim zweiten ein', () => {
    const first = tapField(mine(), NOTHING, 'twos');
    expect(first).toMatchObject({ selection: { field: 'twos' }, action: null });
    const second = tapField(mine(), first.selection, 'twos');
    expect(second.action).toEqual({ type: 'score', category: 'twos' });
    expect(tapField(mine({ current: 1 }), NOTHING, 'twos').action).toBeNull();
  });

  it('zeigt am Knopf Würfeln, Eintragen oder Streichen', () => {
    expect(mainButton(mine({ dice: null, rolls: 0 }), NOTHING, false)).toMatchObject({
      kind: 'roll',
      left: 3,
    });
    expect(mainButton(mine(), { ...NOTHING, field: 'twos' }, false).kind).toBe('score');
    expect(mainButton(mine(), { ...NOTHING, field: 'kniffel' }, false).kind).toBe('strike');
    expect(mainButton(mine({ rolls: 3 }), NOTHING, false).action).toBeNull();
    const all = { held: [true, true, true, true, true], field: null };
    expect(mainButton(mine(), all, false).action).toBeNull();
  });
});

describe('Sitzung', () => {
  it('setzt den Menschen auf Platz 0 und bis zu fünf Bots dazu', () => {
    expect(fresh(5).names).toEqual(['Du', 'Karl', 'Greta', 'Otto', 'Ilse', 'Bruno']);
  });

  it('wertet am Ende, führt den Sitzungszettel und wechselt den Anfang', () => {
    const done = finish(fresh());
    expect(done.myRounds).toHaveLength(13);
    expect(done.board.totals).toEqual(done.result?.placementPoints);
    const next = nextGame(done, profile, createRng(2));
    expect(next.result).toBeNull();
    expect(next.state.current).not.toBe(fresh().state.starter);
  });

  it('übersteht das Speichern und verwirft Unbrauchbares', () => {
    const match = fresh(2);
    expect(parseMatch(JSON.parse(JSON.stringify(match)))).toEqual(match);
    const old = JSON.parse(JSON.stringify(match)) as Record<string, unknown>;
    delete old.ratingChange;
    expect(parseMatch(old)?.ratingChange).toBeNull();
    expect(parseMatch(null)).toBeNull();
    expect(parseMatch({ names: ['Du'] })).toBeNull();
  });
});

describe('Statistik', () => {
  it('bucht eine beendete Partie je Feld, Runde und Stufe', () => {
    const done = finish(fresh());
    const stats = addGame(EMPTY_STATS, done);
    const total = done.result?.totals[HUMAN] ?? 0;
    expect(stats).toMatchObject({ games: 1, totalSum: total, best: total });
    expect(stats.rounds.reduce((a, b) => a + b, 0)).toBe(total);
    expect(stats.levels.mittel?.games).toBe(1);
    expect(addGame(EMPTY_STATS, fresh())).toBe(EMPTY_STATS);
    expect(parseStats({ games: 2 })?.fields).toHaveLength(13);
    expect(parseStats('kaputt')).toBeNull();
  });
});

describe('Speicher', () => {
  it('liefert bei gesperrtem oder kaputtem Speicher den Standardwert', () => {
    // Im Test gibt es kein localStorage; das entspricht einem gesperrten Speicher.
    expect(load('x', () => 1, 7)).toBe(7);
    expect(() => {
      save('x', 1);
    }).not.toThrow();
  });
});

describe('Texte und Tempo', () => {
  it('nennt gehaltene Würfel', () => {
    expect(heldText([6, 4, 6, 1, 2], [true, false, true, false, false])).toBe('zwei Sechsen');
    expect(heldText([6, 4, 5, 1, 2], [true, true, true, false, false])).toBe(
      'eine Sechs, eine Fünf und eine Vier',
    );
  });

  it('schreibt Einträge und Vorzeichen', () => {
    const names = ['Du', 'Karl'];
    const struck = { type: 'struck', player: 1, category: 'kniffel', extraBonus: 0 } as const;
    expect(entryText(names, struck)).toBe('Karl streicht Kniffel.');
    expect(entryText(names, { ...struck, player: 0 })).toBe('Du streichst Kniffel.');
    expect([signed(2), signed(-1.5), signed(0)]).toEqual(['+2', '−1,5', '0']);
  });

  it('kennt Normal als Vorgabe', () => {
    expect(tempoById('quatsch').id).toBe('normal');
  });
});
