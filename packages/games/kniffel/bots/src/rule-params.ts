import type { Category } from '@kniffel/engine';

/** Stellschrauben des RuleBot. */
export interface RuleParams {
  /** Wie stark Punkte über oder unter drei Gleichen oben zählen (Jagd auf den Bonus). */
  readonly bonusWeight: number;
  /** Wie viel vom üblichen Ertrag eines Felds als Preis fürs Belegen abgezogen wird. */
  readonly reserveWeight: number;
  /** Ab diesem Wert wird eine angefangene Straße statt Gleicher gehalten; 0 = nie. */
  readonly straightHunt: number;
  /** Zusätzlicher Zug eines Paars gegen die Straße, solange der Kniffel frei ist. */
  readonly kniffelHunt: number;
  /** Grundpreis fürs Streichen. */
  readonly strikeCost: number;
  /** Alle Felder; was vorn steht, wird zuerst gestrichen. */
  readonly strikeOrder: readonly Category[];
}
