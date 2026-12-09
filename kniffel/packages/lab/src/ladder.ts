import type { BotProfile } from '@kniffel/bots';

type OptimalProfile = Extract<BotProfile, { type: 'optimal' }>;

/** So schwach ist die unterste Sprosse. */
const WEAKEST = {
  temperature: 4.2,
  mistakeRate: 0.034,
  // Typische Anfängergewohnheiten: Chance früh nehmen, Pasch gern nehmen.
  preferences: { chance: 7.8, threeOfAKind: 2.6 },
} as const;

const round = (value: number): number => Math.round(value * 1000) / 1000;

/** Sprosse 1 ist die schwächste, die letzte das unveränderte Ausgangsprofil. */
export function ladderProfiles(strong: OptimalProfile, steps: number): OptimalProfile[] {
  if (steps < 2) throw new Error('Eine Leiter hat mindestens zwei Sprossen');
  return Array.from({ length: steps }, (_, i) => {
    // Nahe der Spitze ändert eine kleine Schwäche kaum etwas, deshalb springt die vorletzte
    // Sprosse nicht ganz auf null. So liegen die Sprossen etwa gleich weit auseinander.
    const weakness = i === steps - 1 ? 0 : 1 - (i / (steps - 1)) * 0.8;
    const curve = weakness * weakness;
    const number = String(i + 1).padStart(2, '0');
    return {
      ...strong,
      id: `leiter-${number}`,
      name: `Leiter ${number}`,
      temperature: round(strong.temperature + WEAKEST.temperature * curve),
      mistakeRate: round(strong.mistakeRate + WEAKEST.mistakeRate * curve),
      preferences:
        weakness === 0
          ? strong.preferences
          : {
              chance: round(WEAKEST.preferences.chance * weakness),
              threeOfAKind: round(WEAKEST.preferences.threeOfAKind * weakness),
            },
      rating: null,
    };
  });
}
