import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Entrant } from '@spieltisch/core';

/** Profile eines Spiels als JSON-Dateien in einem Ordner; eingebaute Bots haben keine Datei. */
export interface ProfileStore<Profile> {
  availableProfileIds: () => string[];
  /** Lädt ein Profil; die Kennung eines eingebauten Bots ergibt einen Teilnehmer ohne Profil. */
  loadEntrant: (id: string) => Entrant<Profile>;
  /** Legt ein Profil unter seiner Kennung ab und liefert den Pfad. */
  saveProfile: (profile: Profile) => string;
}

export function createProfileStore<Profile extends { readonly id: string }>(options: {
  readonly dir: string;
  readonly builtinIds: readonly string[];
  /** Prüft die Daten und wirft bei Fehlern; `source` ist der Dateiname für die Meldung. */
  readonly parse: (data: unknown, source: string) => Profile;
}): ProfileStore<Profile> {
  const { dir, builtinIds, parse } = options;
  const availableProfileIds = (): string[] =>
    readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.slice(0, -'.json'.length))
      .sort();
  return {
    availableProfileIds,
    loadEntrant(id) {
      if (builtinIds.includes(id)) return { id, profile: null };
      if (!availableProfileIds().includes(id)) {
        const known = [...availableProfileIds(), ...builtinIds].join(', ');
        throw new Error(`Unbekanntes Profil „${id}“. Vorhanden: ${known}`);
      }
      const file = join(dir, `${id}.json`);
      const profile = parse(JSON.parse(readFileSync(file, 'utf8')), file);
      return { id: profile.id, profile };
    },
    saveProfile(profile) {
      const file = join(dir, `${profile.id}.json`);
      writeFileSync(file, `${JSON.stringify(profile, null, 2)}\n`);
      return file;
    },
  };
}
