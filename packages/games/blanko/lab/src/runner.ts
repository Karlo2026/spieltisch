import { blankoGame } from '@blanko/bots';
import { createRunner, DEFAULT_WORKERS } from '@spieltisch/sim/node';

export { DEFAULT_WORKERS };

/** Rechnet Pakete in Worker-Threads (`worker.ts`); Blanko braucht keine Zusatzdaten. */
export const runner = createRunner(blankoGame, new URL('./worker.ts', import.meta.url), () => null);
