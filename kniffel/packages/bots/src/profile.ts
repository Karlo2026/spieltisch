import { CATEGORIES } from '@kniffel/engine';
import type { Bot } from './bot.ts';
import { createRuleBot } from './rule-bot.ts';
import type { RuleParams } from './rule-params.ts';
import {
  expectNumber,
  expectPermutation,
  expectRecord,
  expectString,
  ValidationError,
} from './validate.ts';

/** Beschreibung eines Gegners als JSON. */
export interface BotProfile {
  readonly id: string;
  readonly name: string;
  readonly type: 'rule';
  /** Wahrscheinlichkeit pro Entscheidung, zufällig zu ziehen statt nach Regeln. */
  readonly mistakeRate: number;
  readonly rule: RuleParams;
  /** Im Labor gemessene Elo-Wertung; null, solange nicht gemessen. */
  readonly rating: number | null;
}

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

/** Prüft geladene Daten und liefert ein typisiertes Profil oder wirft einen ValidationError. */
export function parseProfile(value: unknown, path = 'profile'): BotProfile {
  const raw = expectRecord(value, path);
  if (raw.type !== 'rule') {
    throw new ValidationError(`${path}.type: 'rule' erwartet`);
  }
  return {
    id: expectString(raw.id, `${path}.id`),
    name: expectString(raw.name, `${path}.name`),
    type: raw.type,
    mistakeRate: expectNumber(raw.mistakeRate, `${path}.mistakeRate`, 0, 1),
    rule: parseRuleParams(raw.rule, `${path}.rule`),
    rating:
      raw.rating === null || raw.rating === undefined
        ? null
        : expectNumber(raw.rating, `${path}.rating`),
  };
}

export function botFromProfile(profile: BotProfile): Bot {
  return createRuleBot(profile.rule, profile.mistakeRate);
}
