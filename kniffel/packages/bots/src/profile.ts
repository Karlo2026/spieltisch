import { CATEGORIES, type Category } from '@kniffel/engine';
import type { Bot } from './bot.ts';
import { createGrandmasterBot, type GrandmasterParams } from './grandmaster-bot.ts';
import { createOptimalBot, type Weakness } from './optimal-bot.ts';
import type { ValueTable } from './optimal/table.ts';
import { createRuleBot } from './rule-bot.ts';
import type { RuleParams } from './rule-params.ts';
import {
  expectNumber,
  expectPermutation,
  expectRecord,
  expectString,
  ValidationError,
} from './validate.ts';

interface CommonProfile {
  readonly id: string;
  readonly name: string;
  /** Wahrscheinlichkeit pro Entscheidung, zufällig zu ziehen. */
  readonly mistakeRate: number;
  /** Im Labor gemessene Elo-Wertung; null, solange nicht gemessen. */
  readonly rating: number | null;
}

/** Beschreibung eines Gegners als JSON. */
export type BotProfile = CommonProfile &
  (
    | { readonly type: 'rule'; readonly rule: RuleParams }
    | ({ readonly type: 'optimal' } & Pick<Weakness, 'temperature' | 'preferences'>)
    | ({ readonly type: 'grandmaster' } & Omit<GrandmasterParams, 'mistakeRate'>)
  );

function parseRuleParams(value: unknown, path: string): RuleParams {
  const raw = expectRecord(value, path);
  const number = (key: string): number => expectNumber(raw[key], `${path}.${key}`, 0);
  return {
    bonusWeight: number('bonusWeight'),
    reserveWeight: number('reserveWeight'),
    straightHunt: number('straightHunt'),
    kniffelHunt: number('kniffelHunt'),
    strikeCost: number('strikeCost'),
    strikeOrder: expectPermutation(raw.strikeOrder, `${path}.strikeOrder`, CATEGORIES),
  };
}

function parsePreferences(value: unknown, path: string): Partial<Record<Category, number>> {
  const entries = Object.entries(expectRecord(value, path)).map(([key, bonus]) => {
    if (!(CATEGORIES as readonly string[]).includes(key)) {
      throw new ValidationError(`${path}.${key}: unbekanntes Feld`);
    }
    return [key, expectNumber(bonus, `${path}.${key}`)] as const;
  });
  return Object.fromEntries(entries);
}

/** Prüft geladene Daten und liefert ein typisiertes Profil oder wirft einen ValidationError. */
export function parseProfile(value: unknown, path = 'profile'): BotProfile {
  const raw = expectRecord(value, path);
  const common: CommonProfile = {
    id: expectString(raw.id, `${path}.id`),
    name: expectString(raw.name, `${path}.name`),
    mistakeRate: expectNumber(raw.mistakeRate, `${path}.mistakeRate`, 0, 1),
    rating:
      raw.rating === null || raw.rating === undefined
        ? null
        : expectNumber(raw.rating, `${path}.rating`),
  };
  switch (raw.type) {
    case 'rule':
      return { ...common, type: 'rule', rule: parseRuleParams(raw.rule, `${path}.rule`) };
    case 'optimal':
      return {
        ...common,
        type: 'optimal',
        temperature: expectNumber(raw.temperature, `${path}.temperature`, 0),
        preferences: parsePreferences(raw.preferences, `${path}.preferences`),
      };
    case 'grandmaster':
      return {
        ...common,
        type: 'grandmaster',
        samples: expectNumber(raw.samples, `${path}.samples`, 1),
        lastFields: expectNumber(raw.lastFields, `${path}.lastFields`, 1, 13),
        gap: expectNumber(raw.gap, `${path}.gap`, 0),
        candidates: expectNumber(raw.candidates, `${path}.candidates`, 2),
        margin: expectNumber(raw.margin, `${path}.margin`, 0),
      };
    default:
      throw new ValidationError(`${path}.type: 'rule', 'optimal' oder 'grandmaster' erwartet`);
  }
}

/** `table` braucht nur ein OptimalBot-Profil. */
export function botFromProfile(profile: BotProfile, table: ValueTable | null = null): Bot {
  if (profile.type === 'rule') {
    return createRuleBot(profile.rule, profile.mistakeRate);
  }
  if (table === null) {
    throw new Error(`${profile.id} braucht die Tabelle: npm run lab -- solve`);
  }
  return profile.type === 'optimal'
    ? createOptimalBot(table, profile)
    : createGrandmasterBot(table, profile);
}
