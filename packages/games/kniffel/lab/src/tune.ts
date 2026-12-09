import type { BotProfile } from '@kniffel/bots';
import { createRng } from '@spieltisch/core';
import { simulation } from '@kniffel/sim';
import { execute } from './parallel.ts';
import { mutateParams } from './param-space.ts';

export type RuleProfile = Extract<BotProfile, { type: 'rule' }>;

export interface TuneOptions {
  readonly generations: number;
  /** Kandidaten pro Generation. */
  readonly candidates: number;
  /** Partien pro Kandidatenbewertung. */
  readonly games: number;
  readonly seed: number;
  readonly workers: number;
}

interface Generation {
  readonly generation: number;
  /** Vorsprung des besten Kandidaten in der Vorauswahl (Punkte). */
  readonly screening: number;
  /** Vorsprung auf frischen Seeds und sein Standardfehler. */
  readonly confirmation: number;
  readonly standardError: number;
  readonly accepted: boolean;
}

export interface TuneResult {
  readonly start: RuleProfile;
  readonly tuned: RuleProfile;
  readonly history: readonly Generation[];
}

/** Ein neuer Champion muss sich auf frischen Seeds um so viele Standardfehler bestätigen. */
const SIGNIFICANCE = 2;

/** Ø Endsumme allein am Tisch: Gegner ändern am Spiel des RuleBot nichts. */
async function measure(profile: RuleProfile, games: number, seed: number, workers: number) {
  const run = simulation([{ kind: 'profile', id: profile.id, profile }], games, seed);
  const [entrant] = (await execute(run, workers)).entrants;
  if (entrant === undefined) throw new Error('Messung ohne Ergebnis');
  return entrant.score;
}

/**
 * Sucht per Selbstspiel bessere Parameter. Jede Generation treten Mutationen auf denselben Seeds
 * gegen den Champion an; nur der Beste wird auf frischen Seeds nachgemessen und bei signifikantem
 * Vorsprung neuer Champion. So setzt sich keiner durch, der nur Glück hatte.
 */
export async function tune(start: RuleProfile, options: TuneOptions): Promise<TuneResult> {
  const { games, workers } = options;
  const rng = createRng(options.seed);
  let champion = start;
  const history: Generation[] = [];
  for (let generation = 1; generation <= options.generations; generation++) {
    const screeningSeed = rng.nextInt(2 ** 30);
    const base = (await measure(champion, games, screeningSeed, workers)).mean;
    let best = champion;
    let screening = -Infinity;
    for (let i = 0; i < options.candidates; i++) {
      const candidate = { ...champion, rule: mutateParams(champion.rule, rng), rating: null };
      const lead = (await measure(candidate, games, screeningSeed, workers)).mean - base;
      if (lead > screening) {
        best = candidate;
        screening = lead;
      }
    }
    const seed = rng.nextInt(2 ** 30);
    const challenger = await measure(best, games * 4, seed, workers);
    const reference = await measure(champion, games * 4, seed, workers);
    const confirmation = challenger.mean - reference.mean;
    const standardError = Math.hypot(challenger.standardError, reference.standardError);
    const accepted = confirmation > SIGNIFICANCE * standardError;
    if (accepted) champion = best;
    history.push({ generation, screening, confirmation, standardError, accepted });
  }
  return {
    start,
    tuned: { ...champion, id: `${start.id}-getunt`, name: `${start.name} (getunt)` },
    history,
  };
}
