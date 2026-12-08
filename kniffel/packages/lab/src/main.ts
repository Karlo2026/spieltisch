// Kommandozeile des Labors. Aufruf aus dem Wurzelverzeichnis: npm run lab -- <befehl> [optionen]
import { parseArgs } from 'node:util';
import { resultFiles, simulation, toMarkdown, tournament, type Run } from '@kniffel/sim';
import { writeRunFiles } from './files.ts';
import { closeWorkers, DEFAULT_WORKERS, execute } from './parallel.ts';
import { availableProfileIds, loadEntrant, saveProfile } from './profile-store.ts';
import { tuneFiles } from './tune-report.ts';
import { tune } from './tune.ts';

const USAGE = `Kniffel-Labor

  npm run lab -- simulate   --seats basis,gierig [--games 10000]
  npm run lab -- tournament [--profiles a,b,c] [--players 4] [--games 20000]
  npm run lab -- tune       --profile basis [--generations 20] [--candidates 8] [--games 4000] [--save]

Für alle Befehle: [--seed 1] [--workers N]

Profile liegen in packages/lab/profiles; „zufall“ und „gierig“ sind eingebaut.
Ohne --profiles spielt das Turnier mit allen Profilen und beiden eingebauten Bots.
tune --save legt das Ergebnis als <profil>-getunt.json in packages/lab/profiles ab.`;

const OPTIONS = {
  seats: { type: 'string' },
  profiles: { type: 'string' },
  profile: { type: 'string' },
  generations: { type: 'string', default: '20' },
  candidates: { type: 'string', default: '8' },
  players: { type: 'string', default: '4' },
  games: { type: 'string' },
  seed: { type: 'string', default: '1' },
  workers: { type: 'string', default: String(DEFAULT_WORKERS) },
  save: { type: 'boolean', default: false },
  help: { type: 'boolean', default: false },
} as const;

type Values = ReturnType<typeof parseArgs<{ options: typeof OPTIONS }>>['values'];

/** Was ein Befehl hinterlässt: Konsolentext und Dateien für den Ergebnisordner. */
interface CommandOutput {
  readonly text: string;
  readonly files: Readonly<Record<string, string>>;
}

function positiveInt(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`--${name} braucht eine positive ganze Zahl, nicht „${value}“`);
  }
  return parsed;
}

const list = (value: string): string[] =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

async function report(run: Run, workers: number): Promise<CommandOutput> {
  const result = await execute(run, workers);
  return { text: toMarkdown(result), files: resultFiles(result) };
}

async function run(command: string | undefined, values: Values): Promise<CommandOutput | null> {
  const seed = positiveInt(values.seed, 'seed');
  const workers = positiveInt(values.workers, 'workers');
  const games = (fallback: number): number =>
    positiveInt(values.games ?? String(fallback), 'games');

  switch (command) {
    case 'simulate': {
      if (values.seats === undefined) throw new Error('simulate braucht --seats');
      const seats = list(values.seats).map(loadEntrant);
      return report(simulation(seats, games(10_000), seed), workers);
    }
    case 'tournament': {
      const ids = values.profiles ?? [...availableProfileIds(), 'gierig', 'zufall'].join(',');
      const entrants = list(ids).map(loadEntrant);
      const players = positiveInt(values.players, 'players');
      return report(tournament(entrants, players, games(20_000), seed), workers);
    }
    case 'tune': {
      const entrant = loadEntrant(values.profile ?? '');
      if (entrant.kind !== 'profile') throw new Error('tune braucht --profile mit einem RuleBot');
      const options = {
        generations: positiveInt(values.generations, 'generations'),
        candidates: positiveInt(values.candidates, 'candidates'),
        games: games(4000),
        seed,
        workers,
      };
      const result = await tune(entrant.profile, options);
      const files = tuneFiles(result, options);
      const saved = values.save ? `\nProfil gespeichert: ${saveProfile(result.tuned)}` : '';
      return { text: `${files['report.md'] ?? ''}${saved}`, files };
    }
    default:
      return null;
  }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({ options: OPTIONS, allowPositionals: true });
  const command = positionals[0];
  const started = performance.now();
  const output = values.help ? null : await run(command, values);
  if (output === null || command === undefined) {
    console.log(USAGE);
    return;
  }
  console.log(output.text);
  console.log(`Dauer: ${((performance.now() - started) / 1000).toFixed(1)} s`);
  console.log(`Ergebnisse: ${writeRunFiles(command, Number(values.seed), output.files)}`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => closeWorkers());
