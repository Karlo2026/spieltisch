/** Die Spielregeln zum Nachlesen, wie sie die Engine umsetzt. */
export function RulesPage({ onBack }: { readonly onBack: () => void }) {
  return (
    <div className="overlay page">
      <h2>Regeln</h2>
      <p>
        Fünf Würfel, 13 Runden. In deinem Zug würfelst du bis zu dreimal und darfst dazwischen
        beliebige Würfel halten oder wieder freigeben. Nach jedem Wurf darfst du eintragen, nach dem
        dritten musst du.
      </p>
      <p>Jedes Feld wird genau einmal belegt. Passt nichts, wird ein Feld gestrichen.</p>
      <h2>Oberer Teil</h2>
      <p>
        Einser bis Sechser zählen die Summe dieser Augen. Ab 63 Punkten oben gibt es{' '}
        <strong>35 Bonus</strong> – das sind im Schnitt drei Gleiche je Feld.
      </p>
      <h2>Unterer Teil</h2>
      <table>
        <tbody>
          {[
            ['Dreierpasch', 'drei gleiche', 'alle Augen'],
            ['Viererpasch', 'vier gleiche', 'alle Augen'],
            ['Full House', 'drei und zwei gleiche', '25'],
            ['Kleine Straße', 'vier in Folge', '30'],
            ['Große Straße', 'fünf in Folge', '40'],
            ['Kniffel', 'fünf gleiche', '50'],
            ['Chance', 'jeder Wurf', 'alle Augen'],
          ].map((row) => (
            <tr key={row[0]}>
              {row.map((cell) => (
                <td key={cell}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Weitere Kniffel zählen nicht extra. Ein Kniffel ist kein Full House.</p>
      <h2>Wertung</h2>
      <p>
        Je Partie: Sieger +2, Letzter −2, ab vier Spielern Zweiter +1 und Vorletzter −1. Bei
        gleicher Endsumme wird der Platz geteilt. Wer anfängt, wechselt von Partie zu Partie.
      </p>
      <button type="button" className="main-button" onClick={onBack}>
        Zurück
      </button>
    </div>
  );
}
