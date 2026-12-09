import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { BotProfile } from '@kniffel/bots';
import type { RunResult } from '@kniffel/bots';
import { execute, tournament } from './runner.ts';
import { availableProfileIds, loadEntrant } from './profile-store.ts';

const APP_PROFILES = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'app',
  'public',
  'kniffel',
  'profiles.json',
);

/** Welche Sprosse welche Stufe ist, als Anteil der Leiterhöhe. */
const LEVELS = [
  { key: 'anfaenger', label: 'Anfänger', height: 0 },
  { key: 'mittel', label: 'Mittel', height: 1 / 3 },
  { key: 'stark', label: 'Stark', height: 2 / 3 },
  { key: 'meister', label: 'Meister', height: 1 },
] as const;

interface AppProfiles {
  readonly measured: { readonly players: number; readonly games: number; readonly seed: number };
  readonly levels: readonly {
    readonly key: string;
    readonly label: string;
    readonly profile: BotProfile;
  }[];
  readonly ladder: readonly BotProfile[];
}

/** Vermisst alle Sprossen in einem eigenen Turnier, damit die Wertungen zu den Profilen passen. */
export async function buildAppProfiles(
  players: number,
  games: number,
  seed: number,
  workers: number,
): Promise<{ profiles: AppProfiles; result: RunResult }> {
  const entrants = availableProfileIds()
    .filter((id) => id.startsWith('leiter-'))
    .map(loadEntrant);
  const result = await execute(tournament(entrants, players, games, seed), workers);
  const ladder = entrants.map((entrant) => {
    if (entrant.profile === null) throw new Error('Die Leiter besteht nur aus Profilen');
    return { ...entrant.profile, rating: result.elo?.[entrant.id] ?? null };
  });
  const levels = LEVELS.map(({ key, label, height }) => {
    const profile = ladder[Math.round(height * (ladder.length - 1))];
    if (profile === undefined) throw new Error('Keine Leiter vorhanden: npm run lab -- ladder');
    return { key, label, profile };
  });
  return { profiles: { measured: { players, games, seed }, levels, ladder }, result };
}

export function writeAppProfiles(profiles: AppProfiles): string {
  mkdirSync(dirname(APP_PROFILES), { recursive: true });
  writeFileSync(APP_PROFILES, `${JSON.stringify(profiles, null, 2)}\n`);
  return APP_PROFILES;
}
