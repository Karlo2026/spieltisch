# ADR 0004: Simulationslabor

**Status:** angenommen (Phase 4)

## Entscheidungen

- **Rechnen in `sim`, Drumherum in `lab`.** `sim` ist rein (keine Node-Module) und enthält Pakete,
  Zählen, Statistik, Elo und die Berichte; `lab` enthält Kommandozeile, Worker, Dateien und `tune`.
  Ein Lauf ist `{ tasks, finish }`: Wer die Pakete rechnet, ist egal. So nutzt die App später
  denselben Code.
- **Nur Summen statt Einzelpartien:** Jedes Paket liefert addierbare Zähler (Histogramm der
  Endsummen, Summen je Runde und Feld, paarweise Vergleiche). Das braucht auch bei 100.000 Partien
  kaum Speicher.
- **Reproduzierbar wie in Blanko:** Pakete zu 100 Partien mit abgeleitetem Seed, zusammengesetzt in
  Paketreihenfolge. Ergebnisdateien ohne Laufzeit und Zeitstempel. Ein Test vergleicht 1 und 3
  Worker byte-genau. Wer anfängt, wechselt von Partie zu Partie.
- **Kennzahlen:**
  - Ø Punkte je Runde ist der Zuwachs der Gesamtsumme; der obere Bonus zählt in der Runde, in der
    er erreicht wird.
  - Ein geteilter erster Platz zählt anteilig als Sieg.
  - Im Elo zählt ein Gleichstand für beide als halber Sieg.
- **Elo als Bradley-Terry-Schätzung** wie in Blanko.
- **`tune` misst die Ø Endsumme allein am Tisch**, nicht Platzierungspunkte wie in Blanko: Der
  RuleBot reagiert nicht auf Gegner, und die Endsumme misst bei gleicher Partienzahl genauer.
  Mutiert werden die fünf Zahlen und manchmal die Streichreihenfolge; ein Kandidat muss sich auf
  frischen Seeds um zwei Standardfehler bestätigen. Eine reine Zufallssuche gibt es nicht.
- **`playGame` hat einen Beobachter** bekommen, damit `sim` Runde und Feld mitzählen kann.
- **Kommandozeile ohne Bibliothek** (`parseArgs`).

## Geschwindigkeit

100.000 Partien eines RuleBot allein dauern auf dem Mac rund 5 Sekunden (alle Kerne).

## Noch offen

`solve`, `ladder`, `export` und `analyze` kommen mit dem OptimalBot (Phase 5).

## Abhängigkeiten

| Paket         | Warum                                                                  |
| ------------- | ---------------------------------------------------------------------- |
| `@types/node` | Typen für `node:fs`, `node:util` und `node:worker_threads` (nur `lab`) |

Ergebnisse: [erste Messung](../labor/2026-12-08-erste-messung.md).
