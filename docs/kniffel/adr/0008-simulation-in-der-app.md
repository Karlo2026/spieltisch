# ADR 0008: Simulation in der App

**Status:** angenommen (Phase 8)

## Entscheidungen

- **Gleicher Code wie im Labor.** Die Seite baut ihren Lauf mit `simulation(...)` aus `packages/sim`,
  genau wie `npm run lab -- simulate`. Nur das Rechnen der Pakete unterscheidet sich: Das Labor nimmt
  Node-Worker, die App Web Worker.
- **Ein Pool über `WorkerLike`** (`session/sim-pool.ts`): verteilt die Pakete, meldet Fortschritt,
  bricht ab (`AbortSignal`, beendet alle Worker) und setzt die Ergebnisse in Paketreihenfolge
  zusammen. Weil er sich nur an die Schnittstelle hält, lässt er sich im Test mit Attrappen prüfen.
- **Worker-Zahl:** Kerne − 1, höchstens 6, mindestens 1 (`navigator.hardwareConcurrency`). Jeder
  Worker bekommt die Tabelle des OptimalBot einmal.
- **Gleicher Seed, gleiche Zahlen** ist dreifach abgesichert:
  - Pool-Test: 1 und 4 Worker ergeben dieselben Dateien wie die direkte Rechnung.
  - Labor-Test: Aus `profiles.json` (App) und den Profildateien (Labor) gebaute Läufe ergeben mit
    Seed 5 dieselben `result.json`, `summary.csv`, `report.md`.
  - Von Hand: Mittel gegen Gierig, 1000 Partien, Seed 7: In der App und im Labor stimmen
    Ø Endsumme (183,6 ± 1,23), Median, Streuung, Grenzen, Bonus-, Kniffel- und Siegquote überein.
- **Einstellungen:** 1 bis 6 Plätze, je Platz eine Stufe oder Zufall/Gierig; 1.000, 10.000 oder
  100.000 Partien; Seed optional. Ohne Eingabe wird einer gezogen und im Feld angezeigt.
- **Ergebnis auf Karopapier** mit den Kennzahlen des Labors (Ø Endsumme ± Fehler, Median, Streuung,
  Grenzen, Quoten, Ø je Feld und Streichquote, Ø je Runde, Feld × Runde) und der Verteilung als
  SVG-Balken in Tintenblau.
- **Speichern:** die letzten fünf Ergebnisse unter `kniffel.simulationen.v1`.
- **Export:** CSV und JSON mit denselben Dateien wie das Labor (`summary.csv`, `result.json`), über
  das Teilen-Menü (`navigator.share` mit Datei), sonst als Download.
- **„Meine Partien“:** deine Summen aus der Statistik gegen den OptimalBot (10.000 Partien, Seed 1,
  rund 2 Sekunden auf dem Mac), je Feld und je Runde, rot ab 2 Punkten Rückstand. Die Rechnung läuft
  auf Knopfdruck und wird nicht gespeichert.
- **Zugänge:** Startseite und Menü. Beim Öffnen mitten in der Partie warten die Bots.

## Nicht umgesetzt

Die optionale **Zugbewertung nach der Partie** (Erwartungsverlust je Zug gegenüber dem OptimalBot).
`createRater` aus ADR 0005 liefert dafür schon die Bewertung; es fehlt das Mitschreiben der Züge in
der Sitzung und die Anzeige.

## Messwerte

100.000 Partien Mittel gegen Gierig brauchen im Entwicklungsmodus auf einem Mac mit 10 Kernen
rund 17 Sekunden. Auf dem iPhone ist mit mehr zu rechnen; deshalb gibt es Abbrechen und die
Stufen 1.000 und 10.000.

## Geprüft

- Im Browser (375 × 812): Einstellungen, Lauf mit Fortschrittsbalken, Abbrechen, Ergebnis mit
  Balken und Tabellen, „Meine Partien“, Zugang von der Startseite.
- **Nicht geprüft:** das Teilen-Menü auf dem iPhone und der Download-Ausweg, die Dauer auf dem
  iPhone, 100.000 Partien mit sechs Plätzen.

## Abhängigkeiten

Keine neuen (nur das eigene Paket `@kniffel/sim` in der App).
