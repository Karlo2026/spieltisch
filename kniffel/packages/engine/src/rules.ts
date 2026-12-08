/**
 * Alle Regeln, die man anders spielen kann. Wer eine ändern will, ändert nur diese Datei.
 *
 * Die ersten vier hat der Auftraggeber vor Phase 2 entschieden. Annahmen ohne sinnvolle
 * Alternative sind keine Schalter; sie stehen mit Nummer in docs/regeln.md.
 */
export interface RuleOptions {
  /** +50 für jeden weiteren Kniffel, wenn im Kniffelfeld schon 50 stehen. */
  readonly extraKniffelBonus: boolean;
  /** Ein weiterer Kniffel ist Joker: erst das passende obere Feld, sonst unten voll. */
  readonly joker: boolean;
  /** Fünf gleiche Augen gelten auch ohne Joker als Full House. */
  readonly kniffelIsFullHouse: boolean;
  /** Gleiche Endsumme: Platz teilen oder per Los entscheiden. */
  readonly ties: 'share' | 'lot';
  /** Bonus im oberen Teil … */
  readonly upperBonus: number;
  /** … ab dieser Summe. */
  readonly upperBonusThreshold: number;
}

export const RULES: RuleOptions = {
  extraKniffelBonus: false,
  joker: false,
  kniffelIsFullHouse: false,
  ties: 'share',
  upperBonus: 35,
  upperBonusThreshold: 63,
};
