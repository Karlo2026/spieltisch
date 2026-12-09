import { CATEGORIES, type Category } from '@kniffel/engine';
import type { EntrantSummary } from './sim-summary.ts';

/** Alles, was ein Lauf festhält; das Gegenstück zu `RunResult` aus `@spieltisch/sim`. */
export interface RunResult {
  readonly command: 'simulate' | 'tournament';
  readonly options: Readonly<Record<string, unknown>>;
  readonly games: number;
  readonly entrants: readonly EntrantSummary[];
  /** Elo je Teilnehmer, nur beim Turnier. */
  readonly elo?: Readonly<Record<string, number>>;
}

/** Deutsche Feldnamen, wie sie auf dem Block stehen. */
export const CATEGORY_LABELS: Readonly<Record<Category, string>> = {
  ones: 'Einser',
  twos: 'Zweier',
  threes: 'Dreier',
  fours: 'Vierer',
  fives: 'Fünfer',
  sixes: 'Sechser',
  threeOfAKind: 'Dreierpasch',
  fourOfAKind: 'Viererpasch',
  fullHouse: 'Full House',
  smallStraight: 'Kleine Straße',
  largeStraight: 'Große Straße',
  kniffel: 'Kniffel',
  chance: 'Chance',
};

const fixed = (value: number, digits = 1): string => value.toFixed(digits);
const percent = (value: number): string => `${fixed(value * 100)} %`;

const HEADER = [
  'Teilnehmer',
  'Plätze',
  'Ø Endsumme',
  '± Fehler',
  'Median',
  'Streuung',
  'Min',
  'Max',
  'Bonus',
  'Kniffel',
  'Siegquote',
  'Ø Platzierung',
  'Elo',
];

function row(result: RunResult, e: EntrantSummary): string[] {
  return [
    e.id,
    String(e.games),
    fixed(e.score.mean),
    fixed(e.score.standardError, 2),
    String(e.score.median),
    fixed(e.score.deviation),
    String(e.score.min),
    String(e.score.max),
    percent(e.bonusRate),
    percent(e.kniffelRate),
    percent(e.winRate),
    fixed(e.placement, 3),
    String(result.elo?.[e.id] ?? ''),
  ];
}

export function toCsv(result: RunResult): string {
  const lines = [HEADER, ...result.entrants.map((e) => row(result, e))].map((line) =>
    line.map((v) => `"${v.replaceAll('"', '""')}"`).join(','),
  );
  return `${lines.join('\n')}\n`;
}

function table(header: readonly string[], rows: readonly (readonly string[])[]): string[] {
  return [header, header.map(() => '---'), ...rows].map((line) => `| ${line.join(' | ')} |`);
}

function details(e: EntrantSummary): string[] {
  const rounds = e.rounds.map((_, i) => String(i + 1));
  return [
    `## ${e.id}`,
    '',
    '### Je Feld',
    '',
    ...table(
      ['Feld', 'Ø Punkte', 'Streichquote'],
      CATEGORIES.map((category, i) => [
        CATEGORY_LABELS[category],
        fixed(e.fields[i]?.mean ?? 0, 2),
        percent(e.fields[i]?.strikeRate ?? 0),
      ]),
    ),
    '',
    '### Ø Punkte je Runde',
    '',
    ...table(rounds, [e.rounds.map((points) => fixed(points))]),
    '',
    '### Welches Feld in welcher Runde (Anteil in %)',
    '',
    ...table(
      ['Feld', ...rounds],
      CATEGORIES.map((category, field) => [
        CATEGORY_LABELS[category],
        ...e.fieldByRound.map((shares) => fixed((shares[field] ?? 0) * 100, 0)),
      ]),
    ),
    '',
    '### Verteilung der Endsumme',
    '',
    ...table(
      ['Von', 'Bis', 'Plätze'],
      e.score.distribution.map((bin) => [
        String(bin.from),
        String(bin.from + 9),
        String(bin.games),
      ]),
    ),
    '',
  ];
}

export function toMarkdown(result: RunResult): string {
  return [
    `# Labor: ${result.command}`,
    '',
    ...Object.entries(result.options).map(([key, value]) => `- ${key}: ${JSON.stringify(value)}`),
    '',
    `${String(result.games)} Partien.`,
    '',
    ...table(
      HEADER,
      result.entrants.map((e) => row(result, e)),
    ),
    '',
    ...result.entrants.flatMap(details),
  ].join('\n');
}

export function resultFiles(result: RunResult): Record<string, string> {
  return {
    'result.json': `${JSON.stringify(result, null, 2)}\n`,
    'summary.csv': toCsv(result),
    'report.md': toMarkdown(result),
  };
}
