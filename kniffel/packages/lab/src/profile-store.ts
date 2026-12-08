import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseProfile, type BotProfile } from '@kniffel/bots';
import { BUILTIN_IDS, builtinEntrant, type Entrant } from '@kniffel/sim';

const PROFILES_DIR = join(import.meta.dirname, '..', 'profiles');

export function availableProfileIds(): string[] {
  return readdirSync(PROFILES_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -'.json'.length))
    .sort();
}

/** Lädt ein Profil aus packages/lab/profiles; „zufall“ und „gierig“ sind eingebaut. */
export function loadEntrant(id: string): Entrant {
  const builtin = builtinEntrant(id);
  if (builtin !== null) {
    return builtin;
  }
  if (!availableProfileIds().includes(id)) {
    const known = [...availableProfileIds(), ...BUILTIN_IDS].join(', ');
    throw new Error(`Unbekanntes Profil „${id}“. Vorhanden: ${known}`);
  }
  const file = join(PROFILES_DIR, `${id}.json`);
  const profile = parseProfile(JSON.parse(readFileSync(file, 'utf8')), file);
  return { kind: 'profile', id: profile.id, profile };
}

/** Legt ein Profil unter seiner ID in packages/lab/profiles ab und liefert den Pfad. */
export function saveProfile(profile: BotProfile): string {
  const file = join(PROFILES_DIR, `${profile.id}.json`);
  writeFileSync(file, `${JSON.stringify(profile, null, 2)}\n`);
  return file;
}
