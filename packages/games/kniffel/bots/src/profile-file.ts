import { parseProfile, type BotProfile } from './profile.ts';
import { expectRecord, expectString, ValidationError } from '@spieltisch/core';

/** Eine wählbare Stufe der App. */
export interface Level {
  readonly key: string;
  readonly label: string;
  readonly profile: BotProfile;
}

/** Inhalt von `profiles.json`: die Stufen und die Leiter mit gemessenen Wertungen. */
export interface ProfileFile {
  readonly levels: readonly Level[];
  readonly ladder: readonly BotProfile[];
}

function expectList(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ValidationError(`${path}: nicht leere Liste erwartet`);
  }
  return value;
}

export function parseProfileFile(value: unknown): ProfileFile {
  const raw = expectRecord(value, 'profiles');
  return {
    levels: expectList(raw.levels, 'profiles.levels').map((item, i) => {
      const path = `profiles.levels[${String(i)}]`;
      const level = expectRecord(item, path);
      return {
        key: expectString(level.key, `${path}.key`),
        label: expectString(level.label, `${path}.label`),
        profile: parseProfile(level.profile, `${path}.profile`),
      };
    }),
    ladder: expectList(raw.ladder, 'profiles.ladder').map((item, i) =>
      parseProfile(item, `profiles.ladder[${String(i)}]`),
    ),
  };
}
