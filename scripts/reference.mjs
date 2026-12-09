// Vergleicht die Ausgaben des Labors mit den Referenzausgaben aus Phase 1.
//
//   node scripts/reference.mjs check  --repo <Ordner> --layout alt|zwischen|neu [--spiel blanko|kniffel]
//   node scripts/reference.mjs update --repo <Ordner> --layout alt|zwischen|neu [--spiel ...]
//
// `alt`: Aufbau der Einzel-Repos (`npm run lab -- simulate …`, Ergebnisse in packages/lab/results).
// `zwischen`: Aufbau nach Phase 2 (`npm run lab:<spiel> -- …`, Ergebnisse in packages/games/<spiel>/lab/results).
// `neu`: Aufbau von Spieltisch (`npm run lab -- <spiel> simulate …`, Ergebnisse unter results/<spiel>).
// Verglichen wird byte-genau. Dateien, die ein Lauf verändert, werden danach wiederhergestellt.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const REFERENCE = join(import.meta.dirname, '..', 'test-data', 'reference');
const manifest = JSON.parse(readFileSync(join(REFERENCE, 'manifest.json'), 'utf8'));

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    repo: { type: 'string' },
    layout: { type: 'string', default: 'alt' },
    spiel: { type: 'string' },
  },
});
const [mode] = positionals;
if ((mode !== 'check' && mode !== 'update') || values.repo === undefined) {
  console.error(
    'Aufruf: node scripts/reference.mjs check|update --repo <Ordner> --layout alt|zwischen|neu',
  );
  process.exit(2);
}
const repo = resolve(values.repo);
const layout = values.layout;
if (layout !== 'alt' && layout !== 'zwischen' && layout !== 'neu')
  throw new Error('--layout kennt nur alt, zwischen und neu');

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const problems = [];
const report = (ok, text) => {
  console.log(`${ok ? 'ok     ' : 'ABWEICHUNG'} ${text}`);
  if (!ok) problems.push(text);
};

const resultsDir = (spiel) =>
  layout === 'alt'
    ? join(repo, 'packages', 'lab', 'results')
    : layout === 'zwischen'
      ? join(repo, 'packages', 'games', spiel, 'lab', 'results')
      : join(repo, 'packages', 'lab', 'results', spiel);
const labCommand = (spiel) =>
  layout === 'zwischen'
    ? ['run', '--silent', `lab:${spiel}`, '--']
    : ['run', '--silent', 'lab', '--'];
const labArgs = (lauf) => (layout === 'neu' ? [lauf.spiel, ...lauf.befehl] : lauf.befehl);
const listDirs = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);

/** Dateien, die `export` und `solve` überschreiben; sie werden nach dem Lauf zurückgelegt. */
const snapshot = (paths) => paths.map((p) => [p, existsSync(p) ? readFileSync(p) : null]);
const restore = (saved) => {
  for (const [path, content] of saved) {
    if (content !== null) writeFileSync(path, content);
  }
};

function runCase(lauf) {
  const dir = resultsDir(lauf.spiel);
  const before = new Set(listDirs(dir));
  const run = spawnSync('npm', [...labCommand(lauf.spiel), ...labArgs(lauf)], {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  if (run.status !== 0) {
    report(false, `${lauf.spiel}/${lauf.id}: Befehl schlug fehl\n${run.stderr}`);
    return;
  }
  const created = listDirs(dir).filter((d) => !before.has(d));
  if (created.length !== 1) {
    report(
      false,
      `${lauf.spiel}/${lauf.id}: ${String(created.length)} neue Ergebnisordner statt 1`,
    );
    return;
  }
  const out = join(dir, created[0] ?? '');
  const target = join(REFERENCE, lauf.spiel, lauf.id);
  const names = readdirSync(out).sort();
  if (mode === 'update') {
    rmSync(target, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
    for (const name of names) writeFileSync(join(target, name), readFileSync(join(out, name)));
    console.log(`geschrieben ${lauf.spiel}/${lauf.id} (${names.join(', ')})`);
  } else {
    const expected = listDirs(target);
    const same = JSON.stringify(expected) === JSON.stringify(names);
    report(same, `${lauf.spiel}/${lauf.id}: Dateien ${names.join(', ')}`);
    for (const name of names.filter((n) => expected.includes(n))) {
      const equal = readFileSync(join(out, name)).equals(readFileSync(join(target, name)));
      report(equal, `${lauf.spiel}/${lauf.id}/${name}`);
    }
  }
  rmSync(out, { recursive: true, force: true });
}

const wanted = (entry) => values.spiel === undefined || entry.spiel === values.spiel;
const filePath = (entry) => {
  const relative =
    layout === 'alt'
      ? entry.alt
      : layout === 'zwischen'
        ? entry.alt.replace('packages/', `packages/games/${entry.spiel}/`)
        : entry.neu;
  if (relative === null)
    throw new Error(`${entry.spiel}/${entry.id}: Pfad für Aufbau „neu“ fehlt im Manifest`);
  return join(repo, relative);
};

// Dateien, die ein Lauf verändern kann, sichern.
const touched = manifest.dateien.filter(wanted).map(filePath);
const saved = snapshot(touched);
try {
  for (const lauf of manifest.laeufe.filter(wanted)) runCase(lauf);

  // Kniffel: Die Tabelle muss sich neu berechnen lassen und dieselben Bytes ergeben.
  if (values.spiel !== 'blanko') {
    const solve = spawnSync(
      'npm',
      [...labCommand('kniffel'), ...(layout === 'neu' ? ['kniffel'] : []), 'solve'],
      { cwd: repo, encoding: 'utf8' },
    );
    report(solve.status === 0, 'kniffel/solve: Befehl');
    const resultsOfSolve = resultsDir('kniffel');
    for (const dir of listDirs(resultsOfSolve).filter((d) => d.startsWith('solve-'))) {
      rmSync(join(resultsOfSolve, dir), { recursive: true, force: true });
    }
  }

  // Feste Dateien: gleiche Prüfsumme wie bei der Aufnahme.
  for (const entry of manifest.dateien.filter(wanted)) {
    const path = filePath(entry);
    const hash = sha256(readFileSync(path));
    const file = join(REFERENCE, entry.spiel, `${entry.id}.sha256`);
    if (mode === 'update') {
      mkdirSync(join(REFERENCE, entry.spiel), { recursive: true });
      writeFileSync(file, `${hash}\n`);
      console.log(`geschrieben ${entry.spiel}/${entry.id}.sha256`);
    } else {
      report(readFileSync(file, 'utf8').trim() === hash, `${entry.spiel}/${entry.id}: Prüfsumme`);
    }
  }
} finally {
  restore(saved);
}

if (problems.length > 0) {
  console.error(`\n${String(problems.length)} Abweichung(en).`);
  process.exit(1);
}
