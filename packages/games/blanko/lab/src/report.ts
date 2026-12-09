import type { BlankoResult } from './commands.ts';

export type RunResult = BlankoResult;

const fixed = (value: number, digits: number): string => value.toFixed(digits);
const percent = (value: number | null): string =>
  value === null ? '–' : `${fixed(value * 100, 1)} %`;

function rows(result: RunResult): string[][] {
  return result.summary.entrants.map((e) => [
    e.id,
    String(e.seatsPlayed),
    percent(e.winRate),
    fixed(e.avgPlacementPoints, 3),
    fixed(e.avgHandPoints, 2),
    String(e.knocks),
    percent(e.knockSuccessRate),
    result.elo?.[e.id] === undefined ? '' : fixed(result.elo[e.id] ?? 0, 0),
  ]);
}

const HEADER = [
  'Teilnehmer',
  'Plätze',
  'Siegquote',
  'Ø Platzierung',
  'Ø Handpunkte',
  'Klopfen',
  'Klopferfolg',
  'Elo',
];

export function toCsv(result: RunResult): string {
  const lines = [HEADER, ...rows(result)].map((line) =>
    line.map((v) => `"${v.replaceAll('"', '""')}"`).join(','),
  );
  return `${lines.join('\n')}\n`;
}

export function toMarkdown(result: RunResult): string {
  const table = [HEADER, HEADER.map(() => '---'), ...rows(result)].map(
    (line) => `| ${line.join(' | ')} |`,
  );
  const options = Object.entries(result.options).map(
    ([key, value]) => `- ${key}: ${JSON.stringify(value)}`,
  );
  return [
    `# Labor: ${result.command}`,
    '',
    ...options,
    '',
    `${String(result.summary.rounds)} Runden, Ø ${fixed(result.summary.avgTurns, 1)} Züge pro Runde, ${String(result.summary.abortedRounds)} ohne Klopfen abgebrochen.`,
    '',
    ...table,
    '',
  ].join('\n');
}

export function resultFiles(result: RunResult): Record<string, string> {
  return {
    'result.json': `${JSON.stringify(result, null, 2)}\n`,
    'summary.csv': toCsv(result),
    'report.md': toMarkdown(result),
  };
}
