import {
  LOWER_CATEGORIES,
  sheetTotals,
  UPPER_CATEGORIES,
  type Category,
  type Entry,
  type GameState,
  type SheetTotals,
} from '@kniffel/engine';
import { HUMAN } from '../session/match.ts';
import { FIELD_NAMES } from '../session/texts.ts';
import type { Fresh } from '../session/use-turns.ts';

interface BlockProps {
  readonly names: readonly string[];
  readonly state: GameState;
  /** Mögliche Einträge des Menschen zum aktuellen Wurf. */
  readonly preview: readonly Entry[];
  readonly selected: Category | null;
  readonly fresh: Fresh | null;
  readonly onTap: (category: Category) => void;
  /** Der eigene Platz; seine Spalte ist die, in die getippt wird. */
  readonly me?: number;
  /** Plätze von Menschen, die gerade nicht verbunden sind (nur online). */
  readonly offline?: ReadonlySet<number>;
}

/** Der Kniffelblock: eine Spalte je Spieler. */
export function Block({
  names,
  state,
  preview,
  selected,
  fresh,
  onTap,
  me = HUMAN,
  offline,
}: BlockProps) {
  const totals = state.sheets.map((sheet) => sheetTotals(sheet, state.rules));
  const running = state.phase.kind !== 'gameOver';

  const sumRow = (label: string, key: keyof SheetTotals, strong = false) => (
    <tr className={`sum${strong ? ' total' : ''}`}>
      <th scope="row">{label}</th>
      {totals.map((t, player) => (
        <td key={names[player]}>{t[key]}</td>
      ))}
    </tr>
  );

  const fieldRow = (category: Category) => {
    const entry = preview.find((e) => e.category === category);
    return (
      <tr
        key={category}
        className={entry ? 'open' : undefined}
        onClick={
          entry
            ? () => {
                onTap(category);
              }
            : undefined
        }
      >
        <th scope="row">{FIELD_NAMES[category]}</th>
        {state.sheets.map((sheet, player) => {
          const score = sheet.scores[category];
          const mine = player === me && entry !== undefined;
          const isFresh = fresh?.player === player && fresh.category === category;
          const className = [
            mine ? 'pencil' : '',
            mine && selected === category ? 'selected' : '',
            isFresh ? 'fresh' : '',
          ].join(' ');
          return (
            <td key={names[player]} className={className.trim() || undefined}>
              {mine ? (
                <button
                  type="button"
                  aria-label={`${FIELD_NAMES[category]}: ${String(entry.points)}`}
                >
                  {entry.points}
                </button>
              ) : score === 0 ? (
                <span className="strike" aria-label="gestrichen" />
              ) : (
                score
              )}
            </td>
          );
        })}
      </tr>
    );
  };

  return (
    <div className="block">
      <table>
        <thead>
          <tr>
            <th />
            {names.map((name, player) => (
              <th
                key={name}
                className={running && state.current === player ? 'current' : undefined}
              >
                {name}
                {offline?.has(player) === true ? (
                  <span className="offline-mark">offline</span>
                ) : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {UPPER_CATEGORIES.map(fieldRow)}
          {sumRow('Summe oben', 'upperSum')}
          {sumRow('Bonus', 'upperBonus')}
          {LOWER_CATEGORIES.map(fieldRow)}
          {sumRow('Summe unten', 'lower')}
          {sumRow('Gesamt', 'total', true)}
        </tbody>
      </table>
    </div>
  );
}
