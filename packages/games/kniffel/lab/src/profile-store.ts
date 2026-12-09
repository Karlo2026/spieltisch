import { BUILTIN_IDS, parseProfile } from '@kniffel/bots';
import { createProfileStore } from '@spieltisch/sim/node';
import { join } from 'node:path';

/** Profile liegen in packages/games/kniffel/lab/profiles; „zufall“ und „gierig“ sind eingebaut. */
export const { availableProfileIds, loadEntrant, saveProfile } = createProfileStore({
  dir: join(import.meta.dirname, '..', 'profiles'),
  builtinIds: BUILTIN_IDS,
  parse: parseProfile,
});
