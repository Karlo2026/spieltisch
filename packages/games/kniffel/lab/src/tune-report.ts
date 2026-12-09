import type { TuneOptions, TuneResult } from './tune.ts';

const signed = (value: number): string => `${value >= 0 ? '+' : ''}${value.toFixed(2)}`;
const HEADER = ['Generation', 'Vorauswahl', 'Bestätigung', 'Std.-Fehler', 'Neuer Champion'];

export function tuneFiles(result: TuneResult, options: TuneOptions): Record<string, string> {
  const rows = result.history.map((g) => [
    String(g.generation),
    signed(g.screening),
    signed(g.confirmation),
    g.standardError.toFixed(2),
    g.accepted ? 'ja' : 'nein',
  ]);
  const { generations, candidates, games, seed } = options;
  const markdown = [
    '# Labor: tune',
    '',
    `Start: ${result.start.id}, ${String(generations)} Generationen à ${String(candidates)} Kandidaten, ${String(games)} Partien je Bewertung, Seed ${String(seed)}.`,
    'Werte: Vorsprung in der Ø Endsumme gegenüber dem jeweiligen Champion.',
    '',
    ...[HEADER, HEADER.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`),
    '',
    '## Ergebnis',
    '',
    '```json',
    JSON.stringify(result.tuned.rule, null, 2),
    '```',
    '',
  ].join('\n');
  return {
    // Worker-Zahl gehört nicht ins Ergebnis, sie ändert nichts daran.
    'result.json': `${JSON.stringify({ options: { generations, candidates, games, seed }, ...result }, null, 2)}\n`,
    'history.csv': `${[HEADER, ...rows].map((row) => row.join(',')).join('\n')}\n`,
    'report.md': markdown,
    'profile.json': `${JSON.stringify(result.tuned, null, 2)}\n`,
  };
}
