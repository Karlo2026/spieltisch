// Worker-Einstieg: führt Arbeitspakete aus, bis der Hauptthread ihn beendet.
import { kniffelGame } from '@kniffel/bots';
import { serveChunks } from '@spieltisch/sim/node';
import { loadTable } from './table-file.ts';

serveChunks(kniffelGame, loadTable);
