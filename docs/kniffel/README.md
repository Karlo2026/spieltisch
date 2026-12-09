# Kniffel

App für das Würfelspiel Kniffel, gebaut nach dem Vorbild von
[Blanko](https://github.com/karlo2026/blanko). Nur zur privaten Nutzung.

- **App (iPhone, PWA):** allein gegen 1 bis 5 Computergegner, mit festen Stufen und einem
  dynamischen Modus; nach dem ersten Öffnen offline.
- **Labor (Mac, Node):** Bots spielen zehntausende Partien, um Strategien zu finden und Stufen zu
  erzeugen und zu vermessen.
- **Simulation (optional, auch in der App):** Durchschnitte je Partie, Runde und Feld.
- **Online-Mehrspieler** (Phase 10) wird nicht gebaut; das Projekt endet mit Phase 9.

## Stand

- Phase 9 „Großmeister“ ist gemessen und **weggelassen**: Gegen den OptimalBot kommt er auf 50,3 %
  Siegquote (etwa 2 Elo), das lohnt keine eigene Stufe ([ADR 0009](docs/adr/0009-grossmeister.md)).
  Die Stufen bleiben Anfänger bis Meister.
- Phase 8 „Simulation in der App“: Seite „Simulation“ mit Web Workern, Export und
  dem Vergleich „Meine Partien“ gegen den OptimalBot
  ([ADR 0008](docs/adr/0008-simulation-in-der-app.md)). Gleicher Seed liefert dieselben Zahlen wie
  `npm run lab -- simulate`.
- Phase 7 „Dynamischer Modus und Spielerwertung“: Deine Stärke läuft nach jeder
  Partie mit, „Dynamisch“ wählt passende Gegner ([ADR 0007](docs/adr/0007-dynamischer-modus.md)).
- Phase 6 „App“: offline spielbar mit vier Stufen, Tempo, Animationen, Statistik
  und Fortsetzen ([ADR 0006](docs/adr/0006-app.md)).
- **Veröffentlicht unter https://karlo2026.github.io/kniffel/**
- Phase 5 „OptimalBot“: berechnete Tabelle (Erwartungswert 245,87), Leiter mit
  vier Stufen ([ADR 0005](docs/adr/0005-optimal-bot.md),
  [Strategiebericht](docs/labor/2026-12-08-strategie.md)).
- Phase 4 „Labor“: `simulate`, `tournament` mit Elo und `tune`, reproduzierbar
  über mehrere Worker ([ADR 0004](docs/adr/0004-labor.md),
  [erste Messung](docs/labor/2026-12-08-erste-messung.md)).
- Phase 3 „Bots“: Zufall, Gierig, RuleBot, Profile und der Runner `playGame`
  ([ADR 0003](docs/adr/0003-bots.md)).
- Phase 2 „Engine“: Regeln, Zettel, Wertung und Spielablauf, siehe
  [Regeln](docs/regeln.md) und [ADR 0002](docs/adr/0002-engine-design.md).
- Phase 1 „Monorepo und Werkzeuge“ ([ADR 0001](docs/adr/0001-monorepo-und-werkzeuge.md)).

## Engine in Kürze

```ts
import { applyAction, createRng, legalActions, scoreGame, startGame } from '@kniffel/engine';

const rng = createRng(42);
let state = startGame({ playerCount: 3, starter: 0 }, rng);
while (state.phase.kind !== 'gameOver') {
  const action = legalActions(state)[0]; // hier entscheidet ein Bot oder der Mensch
  state = applyAction(state, action, rng).state;
}
const { ranking, placementPoints } = scoreGame(state);
```

## Begriffe

- **Partie:** ein ganzes Kniffelspiel, 13 Runden.
- **Runde:** Jeder Spieler ist einmal am Zug.
- **Zug:** bis zu drei Würfe, dann ein Feld eintragen.
- **Sitzung:** mehrere Partien hintereinander, mit Platzierungspunkten auf einem Sitzungszettel.

## Voraussetzungen

- Node.js ≥ 24
- npm ≥ 10

## Start

```bash
npm install
```

```bash
npm run check
```

## Befehle

Im Wurzelverzeichnis, jeweils für alle Pakete:

| Befehl                 | Wirkung                                                 |
| ---------------------- | ------------------------------------------------------- |
| `npm test`             | Vitest in allen Paketen                                 |
| `npm run lint`         | ESLint (typgeprüfte, strenge Regeln) in allen Paketen   |
| `npm run typecheck`    | `tsc` im Strict-Modus in allen Paketen mit Code         |
| `npm run knip`         | findet ungenutzte Dateien, Exporte und Abhängigkeiten   |
| `npm run format`       | formatiert alles mit Prettier                           |
| `npm run format:check` | prüft die Formatierung                                  |
| `npm run check`        | alles oben Genannte nacheinander, Abschluss jeder Phase |

Nur für die App:

| Befehl                            | Wirkung                       |
| --------------------------------- | ----------------------------- |
| `npm run dev -w @kniffel/app`     | Entwicklungsserver mit Vite   |
| `npm run build -w @kniffel/app`   | statischer Build nach `dist/` |
| `npm run preview -w @kniffel/app` | Build lokal ansehen           |

## Labor

Ergebnisse liegen als `result.json`, `summary.csv` und `report.md` in `packages/lab/results/`.

| Befehl                                                | Wirkung                                |
| ----------------------------------------------------- | -------------------------------------- |
| `npm run lab -- simulate --seats basis-getunt,gierig` | feste Besetzung, Statistik je Profil   |
| `npm run lab -- tournament --profiles basis,gierig`   | wechselnde Besetzung, Elo je Profil    |
| `npm run lab -- tune --profile basis --save`          | sucht bessere RuleBot-Parameter        |
| `npm run lab -- solve`                                | Tabelle für den OptimalBot             |
| `npm run lab -- ladder`                               | Leiter aus dem OptimalBot              |
| `npm run lab -- export`                               | Stufen vermessen, `profiles.json`      |
| `npm run lab -- analyze --profile basis-getunt`       | wo Punkte verloren gehen               |
| `npm run lab -- --help`                               | alle Optionen (`--games`, `--seed`, …) |

Profile liegen in `packages/lab/profiles/`; `zufall` und `gierig` sind eingebaut.

## App aufs iPhone

Jeder Push auf `main` testet, baut und veröffentlicht die App über GitHub Pages
(`.github/workflows/pages.yml`), Ziel: https://karlo2026.github.io/kniffel/.

1. Auf dem iPhone die Seite in Safari öffnen, Teilen → „Zum Home-Bildschirm“.
2. Einmal öffnen, solange Netz da ist; danach läuft die App offline.

Am Mac mit Service Worker ansehen:
`npm run build -w @kniffel/app && npm run preview -w @kniffel/app`.

## Aufbau

```
kniffel/
├─ packages/
│  ├─ engine/   Würfel, Zettel, Wertung, Spielablauf – keine Abhängigkeiten, nur reine Funktionen
│  ├─ bots/     Bot-Schnittstelle, Zufall, Gierig, RuleBot, OptimalBot, Profile, Runner
│  ├─ sim/      Simulieren und Auswerten – rein, läuft in Node und im Browser
│  ├─ lab/      Kommandozeile zum Simulieren auf dem Mac (Node, Worker-Threads)
│  └─ app/      PWA fürs iPhone (Vite + React)
└─ docs/        Regeln, Architekturentscheidungen, Laborberichte
```

Abhängigkeiten zeigen nur nach innen: `app → sim → bots → engine` und `lab → sim → bots → engine`.
