# Kniffel – Regeln, wie die Engine sie umsetzt

Verbindliche Quelle ist der Auftrag. Diese Seite fasst zusammen, wie `packages/engine` ihn umsetzt,
und listet die Annahmen für Grenzfälle.

## Kurzfassung

- 1 bis 6 Spieler, 5 Würfel. Eine Partie hat 13 Runden, in jeder ist jeder Spieler einmal am Zug.
- Ein Zug hat bis zu drei Würfe. Zwischen den Würfen darf man beliebige Würfel halten oder wieder
  freigeben. Nach jedem Wurf darf eingetragen werden, nach dem dritten muss es.
- Jedes Feld wird genau einmal belegt. Passt nichts, wird ein Feld gestrichen (0 Punkte).
- Wer anfängt, wechselt von Partie zu Partie.

## Wertung

| Feld             | Bedingung                            | Punkte               |
| ---------------- | ------------------------------------ | -------------------- |
| Einser – Sechser | –                                    | Summe dieser Augen   |
| Bonus            | oben mindestens 63                   | 35                   |
| Dreierpasch      | mindestens drei gleiche              | Summe aller Augen    |
| Viererpasch      | mindestens vier gleiche              | Summe aller Augen    |
| Full House       | drei gleiche und zwei andere gleiche | 25                   |
| Kleine Straße    | vier Zahlen in Folge                 | 30                   |
| Große Straße     | fünf Zahlen in Folge                 | 40, zählt auch klein |
| Kniffel          | fünf gleiche                         | 50                   |
| Chance           | –                                    | Summe aller Augen    |

**Platzierungspunkte je Partie** wie in Blanko: Sieger +2, Letzter −2, ab 4 Spielern Zweiter +1 und
Vorletzter −1, alle dazwischen 0. Allein am Tisch gibt es 0.

## Entschiedene Regelfragen

Alle Schalter stehen in [`packages/engine/src/rules.ts`](../packages/engine/src/rules.ts).

| Frage                           | Entscheidung                            | Schalter                            |
| ------------------------------- | --------------------------------------- | ----------------------------------- |
| Weitere Kniffel nach dem ersten | zählen nicht extra                      | `extraKniffelBonus`, `joker`        |
| Kniffel auch Full House?        | nein                                    | `kniffelIsFullHouse`                |
| Gleiche Endsumme                | Platz teilen, Punkte der Plätze mitteln | `ties`                              |
| Bonus oben                      | 35 ab 63                                | `upperBonus`, `upperBonusThreshold` |

Beim geteilten Platz entstehen halbe Punkte: Zwei Sieger zu viert bekommen je +1,5.

Die abgeschalteten Varianten sind umgesetzt und getestet. `extraKniffelBonus` gibt +50, wenn im
Kniffelfeld schon 50 stehen. `joker` greift, sobald das Kniffelfeld belegt ist: Ist das passende
obere Feld frei, muss der Wurf dorthin; sonst in ein beliebiges unteres Feld, wobei Full House und
Straßen voll zählen; ist unten alles belegt, wird oben gestrichen.

## Annahmen

| Nr. | Annahme                                                                     |
| --- | --------------------------------------------------------------------------- |
| A1  | Ein Zug beginnt mit einem Wurf aller Würfel; vorher ist nichts erlaubt.     |
| A2  | Bei jedem weiteren Wurf fällt mindestens ein Würfel neu.                    |
| A3  | Jedes freie Feld darf gewählt werden, auch wenn ein anderes Punkte brächte. |
| A4  | Nach dem Eintragen ist der nächste Spieler im Uhrzeigersinn dran.           |
| A5  | Wer die erste Partie einer Sitzung beginnt, wird gelost.                    |
