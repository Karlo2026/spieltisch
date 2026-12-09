import { createRng, type Rng } from '@spieltisch/core';
import { type Action, type GameState } from '@kniffel/engine';
import { pickRandom, type Bot } from './bot.ts';
import { payoff } from './grandmaster/payoff.ts';
import { playOut, soloState } from './grandmaster/playout.ts';
import { createOptimalBot } from './optimal-bot.ts';
import { createRater, type Rated } from './optimal/rate.ts';
import type { ValueTable } from './optimal/table.ts';

/** Stellschrauben des Großmeisters. */
export interface GrandmasterParams {
  /** Rollouts je Entscheidung. */
  readonly samples: number;
  /** Erst wenn so viele eigene Felder oder weniger frei sind, wird gerechnet. */
  readonly lastFields: number;
  /** Nur Entscheidungen, die höchstens so viele Punkte unter der besten liegen, kommen in Frage. */
  readonly gap: number;
  /** Höchstens so viele Kandidaten. */
  readonly candidates: number;
  /** Um so viele Standardfehler muss ein Kandidat besser sein als die Wahl des OptimalBot. */
  readonly margin: number;
  readonly mistakeRate: number;
}

const openFields = (view: GameState): number =>
  Object.values(view.sheets[view.current]?.scores ?? {}).filter((s) => s === null).length;

/**
 * Spielt auf Platzierungspunkte statt auf die Endsumme. Bei Kniffel beeinflussen sich die Spieler
 * nicht: Die Gegner sind nur Verteilungen ihrer Endsumme, die Wahl selbst ist ein Rollout des
 * eigenen Rests mit dem OptimalBot als Spielweise. Gleiche Zufallszahlen für alle Kandidaten.
 */
export function createGrandmasterBot(table: ValueTable, params: GrandmasterParams): Bot {
  const optimal = createOptimalBot(table);
  let rate: { rules: GameState['rules']; run: ReturnType<typeof createRater> } | null = null;
  /** Endsummen der Gegner bleiben im ganzen eigenen Zug gleich; sie werden nur einmal gezogen. */
  let opponents: { key: string; totals: number[][] } | null = null;

  const opponentTotals = (view: GameState, seed: number): number[][] => {
    const others = view.sheets.filter((_, player) => player !== view.current);
    const key = `${String(seed)}:${JSON.stringify(others)}`;
    if (opponents?.key !== key) {
      const totals = Array.from({ length: params.samples }, (_, s) =>
        others.map((sheet, o) =>
          playOut(soloState(sheet, view.rules), null, optimal, createRng(seed + 7919 * o + s)),
        ),
      );
      opponents = { key, totals };
    }
    return opponents.totals;
  };

  const choose = (view: GameState, rng: Rng): Action | null => {
    if (view.dice === null || view.sheets.length < 2 || openFields(view) > params.lastFields) {
      return null;
    }
    if (rate?.rules !== view.rules)
      rate = { rules: view.rules, run: createRater(table, view.rules) };
    const rated: readonly Rated[] = [...rate.run(view)].sort((a, b) => b.value - a.value);
    const [best] = rated;
    const options = rated.filter((r) => best !== undefined && r.value >= best.value - params.gap);
    const candidates = options.slice(0, params.candidates);
    if (best === undefined || candidates.length < 2) return null;

    // Die Gegner hängen nur an ihren Zetteln, deshalb gilt ein Seed je eigenem Zug.
    const seed = hash(view);
    const others = opponentTotals(view, seed);
    const sheet = view.sheets[view.current];
    if (sheet === undefined) return null;
    const start = soloState(sheet, view.rules, { dice: view.dice, rolls: view.rolls });
    const rollSeed = rng.nextInt(2 ** 30);

    const payoffs = candidates.map((candidate) =>
      others.map((opponentTotal, s) =>
        payoff(playOut(start, candidate.action, optimal, createRng(rollSeed + s)), opponentTotal),
      ),
    );
    const base = payoffs[0] ?? [];
    let chosen = 0;
    let bestLead = 0;
    payoffs.forEach((values, c) => {
      if (c === 0) return;
      const diffs = values.map((v, s) => v - (base[s] ?? 0));
      const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const variance =
        diffs.reduce((a, d) => a + (d - mean) ** 2, 0) / Math.max(1, diffs.length - 1);
      const error = Math.sqrt(variance / diffs.length);
      // Wie beim OptimalBot bleiben, außer ein Kandidat ist klar besser (Fluch des Gewinners).
      if (mean > params.margin * error && mean > bestLead) {
        chosen = c;
        bestLead = mean;
      }
    });
    return candidates[chosen]?.action ?? null;
  };

  return {
    chooseAction(view, legal, rng) {
      if (params.mistakeRate > 0 && rng.next() < params.mistakeRate) return pickRandom(legal, rng);
      return choose(view, rng) ?? optimal.chooseAction(view, legal, rng);
    },
  };
}

/** Kurzer Zahlenwert aus allen Zetteln: gleicher Stand, gleiche Gegner-Stichproben. */
function hash(view: GameState): number {
  let h = 17;
  for (const char of JSON.stringify(view.sheets.map((s) => s.scores))) {
    h = (Math.imul(h, 31) + char.charCodeAt(0)) >>> 0;
  }
  return h % 2 ** 30;
}
