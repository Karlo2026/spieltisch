// Befehle des Kniffel-Labors. Aufruf aus dem Wurzelverzeichnis: npm run lab -- kniffel <befehl> [optionen]
import { parseArgs } from 'node:util';
import { resultFiles, toMarkdown } from '@kniffel/bots';
import { list, positiveInt, writeRunFiles } from '@spieltisch/sim/node';
import { analyze, analysisReport } from './analyze.ts';
import { buildAppProfiles, writeAppProfiles } from './export.ts';
import { ladderProfiles } from './ladder.ts';
import { DEFAULT_WORKERS, execute, runner, simulation, tournament } from './runner.ts';
import { availableProfileIds, loadEntrant, saveProfile } from './profile-store.ts';
import { solve } from './table-file.ts';
import { tuneFiles } from './tune-report.ts';
import { tune } from './tune.ts';

const USAGE = `Kniffel-Labor

  npm run lab -- kniffel simulate   --seats basis,gierig [--games 10000]
  npm run lab -- kniffel tournament [--profiles a,b,c] [--players 4] [--games 20000]
  npm run lab -- kniffel tune       --profile basis [--generations 20] [--candidates 8] [--games 4000] [--save]
  npm run lab -- kniffel solve
  npm run lab -- kniffel ladder     [--profile optimal] [--steps 10]
  npm run lab -- kniffel export     [--players 4] [--games 40000]
  npm run lab -- kniffel analyze    [--profile basis-getunt] [--games 2000]

Für alle Befehle: [--seed 1] [--workers N]

Profile liegen in packages/games/kniffel/lab/profiles; „zufall“ und „gierig“ sind eingebaut.
Ohne --profiles spielt das Turnier mit allen Profilen und beiden eingebauten Bots.
tune --save legt das Ergebnis als <profil>-getunt.json in packages/games/kniffel/lab/profiles ab.
solve berechnet die Tabelle des OptimalBot (packages/games/kniffel/app/public/optimal.bin).
ladder schreibt leiter-01 (schwächste) bis leiter-10 (unverändert) in packages/games/kniffel/lab/profiles.
export vermisst die Leiter und schreibt packages/games/kniffel/app/public/profiles.json.`;

const OPTIONS = {
  seats: { type: 'string' },
  profiles: { type: 'string' },
  profile: { type: 'string' },
  generations: { type: 'string', default: '20' },
  steps: { type: 'string', default: '10' },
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

async function report(run: Parameters<typeof execute>[0], workers: number): Promise<CommandOutput> {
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
      if (entrant.profile?.type !== 'rule') {
        throw new Error('tune braucht --profile mit einem RuleBot');
      }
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
    case 'solve': {
      const { path, expected, bytes } = solve();
      const text = `Erwartete Endsumme bei perfektem Spiel: ${expected.toFixed(2)}\n${String(bytes)} Bytes: ${path}`;
      return { text, files: { 'solve.txt': `${expected.toFixed(2)}\n` } };
    }
    case 'ladder': {
      const entrant = loadEntrant(values.profile ?? 'optimal');
      if (entrant.profile?.type !== 'optimal') {
        throw new Error('ladder braucht --profile mit einem OptimalBot');
      }
      const rungs = ladderProfiles(entrant.profile, positiveInt(values.steps, 'steps'));
      const paths = rungs.map(saveProfile);
      return {
        text: `Leiter gespeichert:\n${paths.join('\n')}`,
        files: { 'ladder.json': `${JSON.stringify(rungs, null, 2)}\n` },
      };
    }
    case 'export': {
      const players = positiveInt(values.players, 'players');
      const { profiles, result } = await buildAppProfiles(players, games(40_000), seed, workers);
      const levels = profiles.levels.map(
        (l) => `- ${l.label}: ${l.profile.id} (${String(l.profile.rating)})`,
      );
      const path = writeAppProfiles(profiles);
      return {
        text: `${toMarkdown(result)}\nStufen:\n${levels.join('\n')}\n\nGeschrieben: ${path}`,
        files: {
          ...resultFiles(result),
          'profiles.json': `${JSON.stringify(profiles, null, 2)}\n`,
        },
      };
    }
    case 'analyze': {
      const entrant = loadEntrant(values.profile ?? 'basis-getunt');
      const text = analysisReport(analyze(entrant, games(2000), seed));
      return { text, files: { 'report.md': text } };
    }
    default:
      return null;
  }
}

/** Führt einen Befehl aus; die Ergebnisse landen in einem Ordner unter `resultsDir`. */
export async function runLab(argv: readonly string[], resultsDir: string): Promise<void> {
  const { values, positionals } = parseArgs({
    args: [...argv],
    options: OPTIONS,
    allowPositionals: true,
  });
  const command = positionals[0];
  const started = performance.now();
  try {
    const output = values.help ? null : await run(command, values);
    if (output === null || command === undefined) {
      console.log(USAGE);
      return;
    }
    console.log(output.text);
    console.log(`Dauer: ${((performance.now() - started) / 1000).toFixed(1)} s`);
    console.log(
      `Ergebnisse: ${writeRunFiles(resultsDir, command, Number(values.seed), output.files)}`,
    );
  } finally {
    await runner.close();
  }
}
