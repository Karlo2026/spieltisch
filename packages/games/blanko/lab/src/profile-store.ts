import { parseProfile, blankoGame } from '@blanko/bots';
import { createProfileStore } from '@spieltisch/sim/node';
import { join } from 'node:path';

/** Profile liegen in packages/games/blanko/lab/profiles; „zufall“ ist der eingebaute Zufalls-Bot. */
export const { availableProfileIds, loadEntrant, saveProfile } = createProfileStore({
  dir: join(import.meta.dirname, '..', 'profiles'),
  builtinIds: blankoGame.builtinIds,
  parse: parseProfile,
});
