# ADR 0001: Bestandsaufnahme und Plan für „Spieltisch“

**Status:** Entwurf (Phase 1, wartet auf Okay)

## Ausgangslage

Gelesen und geprüft wurden frische Klone von GitHub (`main`), die alten Ordner blieben unberührt.
Auf beiden lief `npm ci && npm run check` grün.

| Repo    | Stand `main`                            | Commits | Pakete                                   | Tests |
| ------- | --------------------------------------- | ------- | ---------------------------------------- | ----- |
| blanko  | `30189a9` Phase 10 Online-Mehrspieler   | 27      | engine, bots, protocol, lab, server, app | 264   |
| kniffel | `04d80b9` Phase 8 Simulation in der App | 9       | engine, bots, sim, lab, app              | 132   |

Alle Commits tragen `Karlo2026`; es gibt keine anderen Autoren, die beim Umzug zu beachten wären.

### Abweichungen von der Beschreibung im Auftrag

1. **Kniffel ist weiter als beschrieben.** Dynamischer Modus samt Spielerwertung (ADR 0007) und die
   Simulation in der App (ADR 0008) sind fertig und veröffentlicht. Offen sind nur Großmeister und
   Online. Die Phasen 6 und 7 des Auftrags sind für Kniffel also schon gebaut; sie schrumpfen auf
   „nach `core` und `sim` heben“ (siehe Plan).
2. **Der Großmeister liegt halb fertig im alten Kniffel-Ordner**, nicht committet:
   `grandmaster-bot.ts`, Profil und Messläufe (Rollouts mit dem OptimalBot, gegen den OptimalBot
   bisher kein messbarer Vorsprung: Ø Platzierungspunkte −0,02 bei 10.000 Partien zu zweit, Standardfehler etwa 0,02).
   Er gehört nicht zum Referenzstand und kommt in Phase 8 wieder auf den Tisch.
3. **Im lokalen Blanko-Ordner liegt eine nicht eingecheckte Datei**
   (`docs/labor/2026-11-19-auswertung-und-strategie.html`). Sie steht nicht auf GitHub und wird
   deshalb nicht übernommen. Soll sie mit?

## Referenzausgaben

Ablage: `test-data/reference/`, Beschreibung: `manifest.json`, Vergleich: `scripts/reference.mjs`.

```bash
node scripts/reference.mjs check --repo <Ordner> --layout alt --spiel kniffel
```

`--layout alt` meint den Aufbau der Einzel-Repos (`npm run lab -- simulate …`), `--layout neu` den
von Spieltisch (`npm run lab -- kniffel simulate …`); dafür fehlen im Manifest noch die neuen Pfade
der festen Dateien (Spalte `neu`, Phase 3 und 4 tragen sie ein). Verglichen wird byte-genau, Dateien
die ein Lauf verändert (`export`, `solve`), werden danach wiederhergestellt.

| Spiel   | Lauf                           | Befehl (Kurzform)                                                       | Dateien                                            |
| ------- | ------------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------- |
| blanko  | `simulate`                     | `--seats basis,basis,zufall,zufall --games 600 --seed 1`                | result.json, summary.csv, report.md                |
| blanko  | `simulate-ismcts`              | `--seats ismcts-lesen,basis-getunt,zufall --games 100 --seed 2`         | dieselben                                          |
| blanko  | `tournament`                   | `--profiles basis,anfaenger,zufall --players 3 --games 900 --seed 4`    | dieselben                                          |
| blanko  | `tune`                         | `--profile basis --generations 2 --candidates 2 --games 200`            | result.json, history.csv, profile.json, report.md  |
| blanko  | `analyze`                      | `--profile basis-getunt --games 300`                                    | result.json, analysis.csv, report.md               |
| blanko  | `profiles.json`                | Prüfsumme der eingecheckten Datei                                       | sha256                                             |
| kniffel | `simulate`                     | `--seats basis-getunt,optimal,gierig --games 600 --seed 1`              | result.json, summary.csv, report.md                |
| kniffel | `tournament`                   | `--profiles optimal,leiter-04,basis-getunt,gierig,zufall --players 3 …` | dieselben                                          |
| kniffel | `tune`                         | wie Blanko                                                              | wie Blanko                                         |
| kniffel | `analyze`                      | `--profile basis-getunt --games 200`                                    | report.md                                          |
| kniffel | `export`                       | `--games 1500 --seed 2` (schreibt `profiles.json`)                      | result.json, summary.csv, report.md, profiles.json |
| kniffel | `solve`                        | rechnet die Tabelle neu                                                 | Prüfsumme von `optimal.bin`                        |
| kniffel | `profiles.json`, `optimal.bin` | Prüfsummen der eingecheckten Dateien                                    | sha256                                             |

Alle Läufe geben den Seed und die Zahl der Worker an, das Ergebnis hängt von beiden nicht ab.

**Geprüft:** Aufnahme und zwei spätere Vergleichsläufe auf denselben Klonen ergaben ausnahmslos
„ok“ (45 Vergleiche). Ein absichtlich verändertes Byte wird erkannt (Ausstieg mit Code 1).
Dauer: Blanko rund 2,5 Minuten, Kniffel rund 10 Sekunden.

**Bewusst weggelassen:** Blankos `export` (vermisst alle Stufen samt Großmeister, lief über 40
Minuten) und `ladder`. Blankos `profiles.json` ist über die Prüfsumme der eingecheckten Datei
abgedeckt; ob der Export sie noch erzeugt, zeigt sich erst bei einem Neuaufbau der Stufen.

## Bestandsliste: Was ist doppelt, und worin unterscheiden sich die Versionen?

### Gleich (Kopie)

| Datei                                                                                                                       | Bemerkung                          |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `tsconfig.base.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `.editorconfig`, `.gitignore`, `knip.json` | Byte-gleich                        |
| `engine/src/rng.ts`, `rng.test.ts`, `list.ts`, `engine/tsconfig.json`, `app/tsconfig.json`                                  | Byte-gleich                        |
| `app/src/main.tsx`                                                                                                          | bis auf Importe gleich             |
| Icons                                                                                                                       | gleiche Dateinamen, anderer Inhalt |

### Gleicher Kern, kleine Unterschiede (zusammenführen)

| Bereich                                    | Blanko                                                                                                        | Kniffel                                                                  | Unterschied, den `core` kennen muss                                                                                                                                                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platzierungspunkte                         | `scoring.ts`                                                                                                  | `scoring.ts`                                                             | Rechnung gleich für 2 bis 6 Spieler. Kniffel kennt zusätzlich 1 Spieler (alle 0) und halbe Punkte bei geteiltem Platz                                                                                                                                    |
| Elo (Bradley-Terry)                        | `lab/elo.ts`                                                                                                  | `sim/elo.ts`                                                             | `fitElo` ist gleich. Blanko leitet die Paarsiege aus einer Liste von Runden ab, Kniffel zählt sie schon beim Spielen mit (Gleichstand halb)                                                                                                              |
| Spielerwertung                             | `session/rating.ts`                                                                                           | `session/rating.ts`                                                      | Formeln gleich (Faktor 40/80, Gegnerwahl über Binomialverteilung). **Gespeichert wird verschieden:** Blanko `{rating, rounds}` unter `blanko.rating.v1`, Kniffel `{rating, games}` unter `kniffel.staerke.v1`. Kniffel zählt Gleichstand als halben Sieg |
| Prüfhelfer für JSON                        | `bots/validate.ts`                                                                                            | `bots/validate.ts`                                                       | `expectRecord/String/Number`, `ValidationError` gleich. Blanko hat zusätzlich `expectList/Integer/NumberList`, Kniffel `expectPermutation`                                                                                                               |
| Profildatei `profiles.json`                | `bots/profile-file.ts`                                                                                        | `bots/profile-file.ts`                                                   | **Verschiedene Form:** Blanko `{playersPerTable, levels[{level,…}], ladder}`, Kniffel `{measured, levels[{key,…}], ladder}`. Beide müssen byte-gleich bleiben                                                                                            |
| Tempo                                      | `session/tempo.ts`                                                                                            | `session/tempo.ts`                                                       | Aufbau gleich, andere Felder (`flightMs` / `rollMs`) und Werte. Gespeichert wird **verschieden**: Blanko als Rohtext (`normal`), Kniffel als JSON (`"normal"`)                                                                                           |
| Speicher                                   | verstreut (`tempo.ts`, `stats.ts`, `rating.ts`, `online.ts`, je mit try/catch)                                | zentral `session/storage.ts` (`kniffel.<name>.v1`)                       | Gleiche Idee, Kniffels Fassung ist die sauberere                                                                                                                                                                                                         |
| Bot-Worker (Browser)                       | `session/bot-client.ts`, `bot.worker.ts`                                                                      | dieselben Namen                                                          | Blanko schickt `BotRequest` mit Sicht und erlaubten Zügen (gemeinsam mit dem Server); Kniffel schickt vorab die Tabelle                                                                                                                                  |
| Bot-Schnittstelle                          | `chooseAction(view: PlayerView, …)` plus **Gedächtnis mit Vergessen** (`Seat {bot, forgetRate}`, `memory.ts`) | `chooseAction(view: GameState, …)`, zustandslos                          | Gleicher Name, anderer Inhalt: Das ist die Stelle für `GameModule` („Bot-Platz aus einem Profil“)                                                                                                                                                        |
| Labor: Pakete und Seeds, Besetzung, Worker | `lab/chunk.ts`, `line-up.ts`, `parallel.ts`, `worker.ts`                                                      | `sim/chunk.ts`, `line-up.ts`, `lab/parallel.ts`, `worker.ts`             | Gleiche Formel für Paketgröße (100) und abgeleitete Seeds. Blanko sammelt Einzelrunden in Listen (`RoundRecord`), Kniffel addiert in `Tally`; das Ergebnisformat von `result.json` ist verschieden                                                       |
| Labor: Befehle                             | `simulate`, `tournament`, `tune`, `ladder`, `export`, `analyze`                                               | `simulate`, `tournament`, `tune`, `ladder`, `export`, `analyze`, `solve` | Aufbau und Option gleich; `tune` optimiert bei Kniffel die Endsumme, bei Blanko Platzierungspunkte                                                                                                                                                       |
| Profile im Labor                           | `lab/profiles/*.json`                                                                                         | `lab/profiles/*.json`                                                    | **Gleiche Dateinamen, anderer Inhalt** (`basis`, `basis-getunt`, `leiter-01` … `leiter-10`). Müssen je Spiel getrennt liegen                                                                                                                             |
| PWA                                        | `vite.config.ts`, `index.html`, `pages.yml`                                                                   | dieselben                                                                | nur Name, Pfade, `bin` im Precache und Server-Variable                                                                                                                                                                                                   |

### Gleich benannt, aber spielspezifisch (bleibt im Spiel)

Regeln und Engine, RuleBot (Blanko mit Gedächtnis, Kniffel mit Halten und Eintragen), IsmctsBot und
Gegnerlesen (Blanko), OptimalBot und Tabelle (Kniffel), Tisch und fliegende Karten (Blanko), Block
und Würfel (Kniffel), Regel- und Statistikseite, Berichte und Kennzahlen im Labor.

### Nur in einem Repo

| Nur Blanko                                                                                                 | Nur Kniffel                                             |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `protocol` (6 Dateien), `server` (9 Dateien), Online-Bildschirme in der App, `.Rhistory` (2 leere Dateien) | `sim` (Paket), Simulationsseite, `solve`, `optimal.bin` |

Alle `.Rhistory`-Dateien sind leer (0 Byte) und gehören nicht zum Projekt.

### Styles

`styles.css`: 98 (Blanko) und 109 (Kniffel) Regeln, davon 44 mit gleichem Selektor. Die Grundfarben
(`--table`, `--paper`, `--ink`, …), Tischmuster, Karopapier, Kopfzeile, Auswahlknöpfe, Hauptknopf,
Überlagerungen, Ergebnistabellen und Textseiten sind gemeinsam. Karten, Flüge und Tisch (Blanko)
sowie Block, Würfel und Simulation (Kniffel) bleiben im Spiel.

### Blanko-Server und Protokoll

Der Server ist zur Hälfte allgemein (Räume, Codes, Plätze, Abwesenheit, Drosselung, Origin,
Bot-Pool, Aufräumen) und zur Hälfte Blanko (`Scoreboard`, Runden, `PlayerView`, Gedächtnis aller
Plätze, `nextRound`). Die Nachrichten sind fest an Blankos `Action`, `GameEvent`, `PlayerView`,
`RoundScore` gebunden. Das ist die Arbeit von Phase 5.

## Plan

Die Reihenfolge des Auftrags bleibt, mit diesen Konkretisierungen:

- **Phase 2 (Umzug):** Basis ist `main` auf GitHub. Verlauf mit `git filter-repo` (siehe Fragen).
  Zwischenstand mit zwei Apps und Laboren unter `packages/games/<spiel>/…` und einer gemeinsamen
  Wurzel. Ordnernamen, die in beiden Repos vorkommen (`app`, `lab`, `docs`), werden je Spiel
  umbenannt, nicht zusammengeworfen.
- **Phase 3 (Kern):** In dieser Reihenfolge, je Schritt mit Vergleich gegen die Referenz:
  Rng, Platzierungspunkte, `fitElo`, Speicher-Helfer, Spielerwertung (mit Lese-Weg für die alten
  Speicherformate), dann `sim` und `lab`, zuletzt `GameModule`.
- **Phase 4 (App):** `profiles.json` und `optimal.bin` liegen im neuen Aufbau unter
  `packages/app/public/<spiel>/`. Die Dateinamen im Cache ändern sich, der Inhalt nicht.
- **Phase 6 und 7** entfallen als Neubau für Kniffel (siehe oben). Offen ist, ob die
  Simulationsseite auch für Blanko gebaut wird. Sie ginge über `sim` und das Spielmodul.
- **Phase 8 (Großmeister):** setzt auf dem halb fertigen Stand auf.

## Wichtig für den Datenumzug (Phase 4)

`localStorage` gehört zur **Herkunft** (Schema, Rechner, Port), nicht zum Pfad. Alle drei Apps
(`/blanko/`, `/kniffel/`, `/spieltisch/`) teilen sich deshalb in Safari und Chrome denselben
Speicher: Die Schlüssel `blanko.*.v1` und `kniffel.*.v1` sind in der neuen App sofort da. Nur eine
auf den **Home-Bildschirm installierte** App hat ihren eigenen, leeren Speicher. „Daten
exportieren/importieren“ ist also nur dafür nötig. Das Format des Codes muss die unterschiedlichen
Speicherformate (Tempo, Stärke) unverändert mitnehmen.

## Fragen

1. **Großmeister:** Reicht es, ihn in Phase 8 neu aufzunehmen? Das lokale Zwischenergebnis liegt
   unverändert im alten Ordner.
2. **Die nicht eingecheckte HTML-Datei in Blanko:** mitnehmen oder weglassen?
3. **`git filter-repo` ist nicht installiert.** Darf ich es mit `pip3 install --user
git-filter-repo` holen? (Eine einzelne Python-Datei.) Sonst bliebe `git filter-branch`, das
   Git selbst bei sich nennt als veraltet.
4. **Phase 6 und 7:** Ist es für dich in Ordnung, dass sie wegen des bereits fertigen Stands
   gestrichen werden, und soll die Simulationsseite für Blanko dazukommen?
