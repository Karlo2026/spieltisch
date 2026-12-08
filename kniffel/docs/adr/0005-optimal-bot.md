# ADR 0005: OptimalBot und Leiter

**Status:** angenommen (Phase 5)

## Dynamische Programmierung

- **Zustand:** belegte Felder (13 Bit) und obere Summe, gekappt bei 63. Gerechnet wird rückwärts
  über die erreichbaren Zustände.
- **Innerhalb eines Zugs** über die 462 Haltemengen (0 bis 5 Würfel ohne Reihenfolge, davon 252
  volle Würfe). Der Erwartungswert einer Menge ist der Mittelwert über den nächsten Würfel, der
  beste Halt eines Wurfs das Maximum über alle Teilmengen. Beides ist ein einziger Durchlauf.
- **Kein Merker für Zusatz-Kniffel:** Sie zählen nach den gewählten Regeln nicht. Mit
  `extraKniffelBonus` oder `joker` bricht `solve` ab, statt falsche Werte zu liefern.
- **Eine Skala für alle Entscheidungen** (`createRater`): Eintragen und Weiterwürfeln bekommen die
  erwartete Restpunktzahl. Daraus folgen Bot, Schwächung, `analyze` und später die Zugbewertung.

## Tabelle

| Punkt          | Wert                                                     |
| -------------- | -------------------------------------------------------- |
| Datei          | `packages/app/public/optimal.bin`, im Repo eingecheckt   |
| Größe          | 1.048.576 Bytes (rund 426 KB gepackt)                    |
| Format         | je Zustand 16 Bit in Hundertstelpunkten                  |
| Berechnen      | rund 10 Sekunden auf dem Mac, ein Kern                   |
| Erwartungswert | 245,87 Punkte, passt zum bekannten Wert für diese Regeln |

Die Ladezeit auf dem iPhone ist erst mit der App messbar (Phase 6). Zwei Tests sichern ab: Die
eingecheckte Datei ist byte-gleich zur Neuberechnung, und 20.000 simulierte Partien liegen
innerhalb von 3 Standardfehlern am Erwartungswert.

Vitest macht aus Importen Getter-Aufrufe; ohne lokale Kopien in `turn-values.ts` dauerte die
Rechnung im Test über zwei Minuten.

## Leiter

- **Schwächung:** Softmax-Temperatur über den Erwartungsverlust, Fehlgriffe (`mistakeRate`) und
  Vorlieben (Chance und Dreierpasch werden zu gern genommen).
- Die unterste Sprosse spielt etwa so viele Punkte wie `gierig` (142). Noch schwächer wäre als
  Gegner nicht reizvoll.
- Die Sprossen liegen rund 25 bis 80 Elo auseinander, oben enger.
- **Breite:** 1180 bis 1741, also breiter als bei Blanko (1318 bis 1652), anders als im Auftrag
  vermutet. Das liegt daran, wie weit nach unten geschwächt wird. Das Glück zeigt sich trotzdem:
  Perfektes Spiel gewinnt gegen „Stark“ nur 65 % der Zweikämpfe.
- **`export`** vermisst die Sprossen in einem eigenen Turnier und schreibt `profiles.json` mit
  Anfänger, Mittel, Stark und Meister. Großmeister folgt in Phase 9.

## Abhängigkeiten

Keine neuen.

Ergebnisse: [Strategiebericht](../labor/2026-12-08-strategie.md).
