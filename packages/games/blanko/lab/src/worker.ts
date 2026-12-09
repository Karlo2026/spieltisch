// Worker-Einstieg: führt Arbeitspakete aus, bis der Hauptthread ihn beendet.
import { blankoGame } from '@blanko/bots';
import { serveChunks } from '@spieltisch/sim/node';

serveChunks(blankoGame, () => null);
