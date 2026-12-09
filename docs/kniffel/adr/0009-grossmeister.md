# ADR 0009: Großmeister – gemessen und weggelassen

**Status:** angenommen (Phase 9). Ergebnis: Der Großmeister wird **nicht** übernommen.

## Aufgabe

Ein Bot, der auf Platzierungspunkte statt auf die Endsumme spielt und dabei die Zettel der Gegner
einbezieht: bei Rückstand mehr Risiko, bei Vorsprung Sicherheit. Er bleibt nur, wenn er im Labor
messbar stärker ist als der OptimalBot.

## Wichtigste Beobachtung

Bei Kniffel stören sich die Spieler nicht. Die Gegner sind für die eigene Wahl nur Verteilungen
ihrer Endsumme, und die liefert die Tabelle des OptimalBot (ADR 0005) für jeden Zettel.

## Versuch 1: Rollouts

Wie vorgeschlagen: Für die aussichtsreichsten Aktionen werden Rollouts gespielt, die Gegner und der
eigene Rest nach dem OptimalBot, bewertet nach Platzierungspunkten.

- **Zu langsam:** Zwei Varianten (256 Rollouts in den letzten sechs Feldern und 128 Rollouts in den
  letzten vier) mussten je 1000 Zweikämpfe gegen den OptimalBot spielen. Nach zehn Minuten war nur
  die erste fertig, die zweite nicht; ich habe abgebrochen. Zum Vergleich: 100.000 Partien des
  OptimalBot allein dauern wenige Sekunden.
- **Kein sicherer Vorsprung:** 51,7 % Siegquote nach 1000 Partien, bei einem Rauschen von etwa
  ±1,6 %.

## Versuch 2: Mittel und Streuung aus Tabellen

Ohne Würfeln gerechnet: Die dynamische Programmierung läuft zusätzlich mit dem zweiten Moment
(Varianztabelle `variance.bin`, 1 MB). Jede Entscheidung hat damit Mittel und Streuung der
eigenen Endsumme, die Gegner ebenso. Mit Normalverteilungen ergeben sich die erwarteten
Platzierungspunkte jeder Aktion; gewählt wird die beste. Zwei Schrauben dämpfen Abweichungen vom
OptimalBot: `gap` (höchstens so viele Punkte schlechter im Mittel) und `margin` (mindestens so viel
Gewinn an Platzierungspunkten).

Die Tabelle stimmt: Streuung 39,8 berechnet gegenüber 39,7 simuliert. Die Rechnung ist schnell
genug (100.000 Zweikämpfe in wenigen Minuten).

### Messung

Großmeister-Variante gegen den OptimalBot, Zweikampf, 100.000 Partien, Seed 31:

| Variante | `gap` | `margin` | Ø Endsumme | Siegquote | Ø Platzierungspunkte |
| -------- | ----- | -------- | ---------- | --------- | -------------------- |
| gm-a     | 12    | 0        | 242,8      | 50,1 %    | +0,006               |
| gm-b     | 12    | 0,01     | 244,5      | 50,1 %    | +0,005               |
| gm-c     | 25    | 0,02     | 244,3      | 50,0 %    | −0,001               |
| gm-d     | 40    | 0,005    | 243,3      | 50,3 %    | +0,011               |

Das Rauschen der Siegquote liegt bei etwa ±0,16 %. Eine erste Fassung ohne `gap` und `margin`
kam bei 200.000 Partien (Seed 21) auf 50,2 % und Ø 241,2.

Die beste Variante (gm-d) habe ich mit neuem Seed nachgemessen, 300.000 Partien (Seed 77):

| Spieler | Ø Endsumme   | Siegquote | Ø Platzierungspunkte |
| ------- | ------------ | --------- | -------------------- |
| gm-d    | 243,3 ± 0,07 | 50,3 %    | +0,012               |
| optimal | 245,7 ± 0,07 | 49,7 %    | −0,012               |

## Entscheidung

Der Vorsprung ist statistisch gerade nachweisbar (rund 3 Standardfehler), praktisch aber
unbedeutend: 50,3 % Siegquote sind etwa **2 Elo-Punkte**. Eine fünfte Stufe „Großmeister“ läge
damit nicht merklich über „Meister“ (dem OptimalBot). Dafür kämen eine zweite Tabelle von 1 MB im
Offline-Cache und zusätzlicher Code. Deshalb entfällt der Großmeister, wie im Auftrag für diesen
Fall vorgesehen. Die Stufen bleiben Anfänger, Mittel, Stark und Meister.

## Mögliche Gründe für den kleinen Gewinn

Vermutungen, nicht geprüft:

- Weil sich die Spieler nicht beeinflussen, bleibt nur Spielraum bei der Wahl zwischen
  gleichwertigen Zügen mit verschiedener Streuung, vor allem in den letzten Zügen.
- Die Normalverteilung ist nur eine Näherung; die Endsummen sind schief und nach oben begrenzt.
  Gegen die Näherung spricht, dass der Bot im Mittel 2 bis 4 Punkte einbüßt, aber kaum an
  Platzierung gewinnt.
- Mehr als zwei Spieler wurden nicht gemessen.

Eine genauere Rechnung (ganze Verteilungen je Zustand statt Mittel und Streuung) wäre der nächste
Schritt, falls das je gewünscht ist.

## Wo der Versuch liegt

Auf dem lokalen Zweig `grossmeister-versuch` (Commit 390b37e), nicht veröffentlicht: Rechnung mit
zweitem Moment, `variance.bin`, `createGrandmasterBot`, Profile gm-a bis gm-d und die Tests zur
Platzierungsrechnung. Auf `main` steht davon nichts.

## Abhängigkeiten

Keine.
