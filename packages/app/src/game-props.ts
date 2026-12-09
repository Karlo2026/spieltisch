/** Was die Hülle einem Spiel mitgibt. */
export interface GameProps {
  /** Zurück zur Spieleauswahl. */
  readonly onHome: () => void;
  /** Raumcode aus einem Einladungslink; das Spiel öffnet dann seine Online-Startseite. */
  readonly invite?: string;
}
