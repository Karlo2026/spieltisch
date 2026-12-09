import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { blankoGame, parseProfileFile as parseBlankoProfiles } from '@blanko/bots';
import { decodeTable, kniffelGame, parseProfileFile as parseKniffelProfiles } from '@kniffel/bots';
import { DICE_COUNT, RULES } from '@kniffel/engine';
import { driverFor, type Driver } from './driver.ts';

/** Die Dateien der App: Profile beider Spiele und Kniffels Bot-Tabelle. */
const PUBLIC = join(import.meta.dirname, '..', '..', 'app', 'public');
const json = (file: string): unknown => JSON.parse(readFileSync(join(PUBLIC, file), 'utf8'));

/** Vorschau bei Kniffel: welche der fünf Würfel gehalten sind. */
function heldPreview(data: unknown): readonly boolean[] | null {
  return Array.isArray(data) &&
    data.length === DICE_COUNT &&
    data.every((held) => typeof held === 'boolean')
    ? data
    : null;
}

/**
 * Alle Spiele des Servers, eine Zeile je Spiel. Ein neues Spiel kommt hier dazu (siehe
 * docs/neues-spiel.md). Die Bot-Tabelle für Kniffel lädt jeder Worker einmal, beim ersten Zug.
 */
export function serverGames(): Driver[] {
  const blanko = parseBlankoProfiles(json('blanko/profiles.json'));
  const kniffel = parseKniffelProfiles(json('kniffel/profiles.json'));
  return [
    driverFor(blankoGame, {
      levels: blanko.levels.map((l) => ({ id: l.level, label: l.label, profile: l.profile })),
      defaultLevel: 'mittel',
      resources: () => null,
    }),
    driverFor(kniffelGame, {
      levels: kniffel.levels.map((l) => ({ id: l.key, label: l.label, profile: l.profile })),
      defaultLevel: 'mittel',
      resources: () =>
        decodeTable(
          new Uint8Array(readFileSync(join(PUBLIC, 'kniffel', 'optimal.bin'))).buffer,
          RULES,
        ),
      parsePreview: heldPreview,
    }),
  ];
}
