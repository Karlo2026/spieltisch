import { createRater, type Rated } from '@kniffel/bots';
import { createRng } from '@spieltisch/core';
import {
  actionKey,
  applyAction,
  legalActions,
  RULES,
  startGame,
  type Category,
} from '@kniffel/engine';
import { botFor } from '@kniffel/bots';
import type { Entrant } from './runner.ts';
import { loadTable } from './table-file.ts';

const KINDS = [
  'Halten nach Wurf 1',
  'Halten nach Wurf 2',
  'Zu früh eingetragen',
  'Falsches Feld',
] as const;
type Kind = (typeof KINDS)[number];

interface Loss {
  count: number;
  points: number;
}

export interface Analysis {
  readonly id: string;
  readonly games: number;
  /** Verlorene Punkte insgesamt je Art des Fehlers. */
  readonly kinds: Readonly<Record<Kind, Loss>>;
  /** Je „gewählt statt besser“ beim Eintragen im falschen Feld. */
  readonly fields: ReadonlyMap<string, Loss>;
}

const best = (rated: readonly Rated[]): Rated =>
  rated.reduce((a, b) => (b.value > a.value ? b : a));

/** Spielt Partien eines Teilnehmers allein und misst jede Entscheidung am perfekten Spiel. */
export function analyze(entrant: Entrant, games: number, seed: number): Analysis {
  const table = loadTable();
  if (table === null) throw new Error('Erst die Tabelle berechnen: npm run lab -- solve');
  const bot = botFor(entrant, table);
  const rate = createRater(table, RULES);
  const rng = createRng(seed);
  const kinds = Object.fromEntries(KINDS.map((k) => [k, { count: 0, points: 0 }])) as Record<
    Kind,
    Loss
  >;
  const fields = new Map<string, Loss>();
  const book = (loss: Loss, points: number): void => {
    loss.count++;
    loss.points += points;
  };

  for (let game = 0; game < games; game++) {
    let state = startGame({ playerCount: 1 }, rng);
    while (state.phase.kind !== 'gameOver') {
      const action = bot.chooseAction(state, legalActions(state), rng);
      if (state.dice !== null) {
        const rated = rate(state);
        const optimal = best(rated);
        // Gleichwertige Haltemuster haben verschiedene Schlüssel, deshalb zählt nur der Wert.
        const chosen = rated.find((r) => sameChoice(r, action, state.dice ?? []));
        const lost = optimal.value - (chosen?.value ?? optimal.value);
        if (lost > 0.005) {
          if (action.type === 'roll') {
            book(kinds[state.rolls === 1 ? 'Halten nach Wurf 1' : 'Halten nach Wurf 2'], lost);
          } else if (optimal.action.type === 'roll') {
            book(kinds['Zu früh eingetragen'], lost);
          } else {
            book(kinds['Falsches Feld'], lost);
            const key = pairKey(action.category, optimal.action.category);
            const loss = fields.get(key) ?? { count: 0, points: 0 };
            book(loss, lost);
            fields.set(key, loss);
          }
        }
      }
      state = applyAction(state, action, rng).state;
    }
  }
  return { id: entrant.id, games, kinds, fields };
}

const pairKey = (chosen: Category, better: Category): string => `${chosen} statt ${better}`;

/** Dieselbe Entscheidung: gleiches Feld bzw. dieselben gehaltenen Augen. */
function sameChoice(
  rated: Rated,
  action: Parameters<typeof actionKey>[0],
  dice: readonly number[],
): boolean {
  if (rated.action.type !== 'roll' || action.type !== 'roll') {
    return actionKey(rated.action) === actionKey(action);
  }
  const kept = (held: readonly boolean[]) =>
    dice
      .filter((_, i) => held[i])
      .sort()
      .join('');
  return kept(rated.action.held) === kept(action.held);
}

export function analysisReport({ id, games, kinds, fields }: Analysis): string {
  const per = (value: number): string => (value / games).toFixed(2);
  const total = KINDS.reduce((sum, kind) => sum + kinds[kind].points, 0);
  const worst = [...fields].sort((a, b) => b[1].points - a[1].points).slice(0, 12);
  return [
    `# Labor: analyze ${id}`,
    '',
    `${String(games)} Partien. Verlust gegenüber perfektem Spiel: ${per(total)} Punkte je Partie.`,
    '',
    '| Art | Fehler je Partie | Punkte je Partie |',
    '| --- | --- | --- |',
    ...KINDS.map((k) => `| ${k} | ${per(kinds[k].count)} | ${per(kinds[k].points)} |`),
    '',
    '| Eingetragen | Fehler je Partie | Punkte je Partie |',
    '| --- | --- | --- |',
    ...worst.map(([key, loss]) => `| ${key} | ${per(loss.count)} | ${per(loss.points)} |`),
    '',
  ].join('\n');
}
