// Kommandozeile des Labors: npm run lab -- <spiel> <befehl> [optionen]
import { join } from 'node:path';
import { LAB_GAMES } from './games.ts';

const USAGE = `Labor für alle Spiele

  npm run lab -- <spiel> <befehl> [optionen]

Spiele: ${Object.keys(LAB_GAMES).join(', ')}
Hilfe zu den Befehlen eines Spiels: npm run lab -- <spiel> --help

Ergebnisse landen unter packages/lab/results/<spiel>/.`;

const [game, ...rest] = process.argv.slice(2);
const run = game === undefined ? undefined : LAB_GAMES[game];
if (game === undefined || run === undefined) {
  console.log(USAGE);
  if (game !== undefined && game !== '--help') process.exitCode = 1;
} else {
  await run(rest, join(import.meta.dirname, '..', 'results', game)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
