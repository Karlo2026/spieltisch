interface SessionSheetProps {
  readonly label: string;
  readonly names: readonly string[];
  readonly totals: readonly number[];
  readonly format: (total: number) => string;
}

/** Zettel aus Karopapier mit den Sitzungspunkten aller Spieler. */
export function SessionSheet({ label, names, totals, format }: SessionSheetProps) {
  return (
    <div className="score-sheet" aria-label={label}>
      <table>
        <thead>
          <tr>
            {names.map((name) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {totals.map((total, player) => (
              <td key={names[player]}>{format(total)}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
