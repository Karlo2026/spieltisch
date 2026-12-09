import {
  botFromProfile,
  greedyBot,
  randomBot,
  type Bot,
  type BotProfile,
  type ValueTable,
} from '@kniffel/bots';

/**
 * Teilnehmer einer Simulation: ein Profil oder ein fest eingebauter Bot.
 * Reine Daten, damit sie an Worker übergeben werden können.
 */
export type Entrant =
  | { readonly kind: 'profile'; readonly id: string; readonly profile: BotProfile }
  | { readonly kind: 'builtin'; readonly id: BuiltinId };

const BUILTIN = { zufall: randomBot, gierig: greedyBot } as const;
type BuiltinId = keyof typeof BUILTIN;

export const BUILTIN_IDS = Object.keys(BUILTIN) as readonly BuiltinId[];

export function builtinEntrant(id: string): Entrant | null {
  const found = BUILTIN_IDS.find((builtin) => builtin === id);
  return found === undefined ? null : { kind: 'builtin', id: found };
}

export function botFor(entrant: Entrant, table: ValueTable | null): Bot {
  return entrant.kind === 'builtin' ? BUILTIN[entrant.id] : botFromProfile(entrant.profile, table);
}
