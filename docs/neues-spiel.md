# Ein neues Spiel einbauen

Ein Spiel erfüllt einmal die Schnittstelle `GameModule` aus `@spieltisch/core`. App, Labor und
Server kennen es nur darüber und über je **eine Zeile** in einer Liste. Dass das ohne Sonderfälle
geht, belegt das Testspiel `packages/core/src/test-game.ts` (Steine nehmen): Es läuft durch
`playMatch`, die Simulation und den Server (`packages/server/src/games.test.ts`, „Testspiel“),
ohne dass dort etwas von ihm wüsste. Es ist ein guter Ausgangspunkt zum Abschreiben.

## 1. Ordner und Pakete

```
packages/games/<spiel>/
  engine/   Regeln: Zustand, erlaubte Aktionen, Aktion anwenden, Sicht, Wertung (nur Abhängigkeit: core)
  bots/     Bots, Profile, Spielmodul (src/game.ts)
  lab/      Befehle, die es nur bei diesem Spiel gibt (optional), und die Profil-Dateien
docs/<spiel>/   regeln.md, adr/, labor/
```

- Paketnamen `@<spiel>/engine`, `@<spiel>/bots`, `@<spiel>/lab`; `package.json` wie bei Blanko oder
  Kniffel (`"exports": "./src/index.ts"`, Skripte `test`, `lint`, `typecheck`), `tsconfig.json`
  mit `"extends": "../../../../tsconfig.base.json"`.
- Die drei Pakete in `workspaces` der Wurzel-`package.json` eintragen, danach `npm install`.
- Abhängigkeiten zeigen nach innen: `bots → engine → core`. Ein Spiel kennt kein anderes.

## 2. Die Engine

Reine Funktionen mit **Zufall nur über den hereingereichten `Rng`** aus `core`:

- Zustand, `start`, `legalActions(state)`, `applyAction(state, action, rng)`, die Ereignisse einer
  Aktion (die App leitet daraus Animationen ab), die **Sicht je Platz** (verdeckte Information
  gehört nicht hinein), wer am Zug ist, wann das Spiel zu Ende ist.
- Wertung: Rangfolge, `places` (1 = Sieger, bei Gleichstand gleich) und `placementPoints`. Die
  Punkte je Platz liefert `placementPointsByPlace(n)` aus `core`; **Gleichstand ist Sache des
  Spiels** (Blanko lost mit dem Rng, Kniffel teilt die Punkte).
- Die Sitzung (Summen über mehrere Runden, wer anfängt) übernimmt `Scoreboard` aus `core`.

## 3. Das Spielmodul (`bots/src/game.ts`)

`GameModule<State, Action, Event, View, Score, Profile, Part, Res, Summary>`:

| Feld                                                               | Aufgabe                                                              |
| ------------------------------------------------------------------ | -------------------------------------------------------------------- |
| `id`, `name`, `minPlayers`, `maxPlayers`                           | Kennung (klein, ohne Leerzeichen), Anzeigename, Spielerzahl          |
| `chooseFirst`, `start`                                             | wer anfängt, neue Runde oder Partie                                  |
| `legalActions`, `apply`, `viewOf`, `current`, `isOver`, `stalled?` | die Engine, durchgereicht                                            |
| `score`                                                            | `Standing`: `ranking`, `places`, `placementPoints` (plus Eigenes)    |
| `parseAction`, `parseProfile`                                      | unbekannte Daten prüfen, `null` bei Unsinn (Server und Protokoll)    |
| `botSeat`                                                          | Bot-Platz: `decide` (zustandslos), optional `perceive` und `observe` |
| `builtinIds`                                                       | eingebaute Bots ohne Profil (etwa `zufall`)                          |
| `sim`                                                              | Kennzahlen: `empty`, `merge`, `pairWins`, `summary`, `prepare`       |

- **Gedächtnis** (Blanko vergisst Karten) steckt im Bot-Platz: `observe` sieht die Ereignisse,
  `perceive` filtert die Sicht, `decide` wählt auf der gefilterten Sicht. So muss der Server
  nichts davon wissen und kann `decide` in einen Worker legen.
- **`sim.prepare`** liefert die Funktion, die eine Partie spielt und mitzählt. Sie nutzt
  `playMatch` aus `core`. Die Reihenfolge der Felder von `summary` ist die Reihenfolge in
  `result.json`.
- Tests wie bei Blanko und Kniffel (`game.test.ts`): eine Partie zu Ende, `parseAction`
  erkennt jede erlaubte Aktion nach `JSON.parse(JSON.stringify(…))` wieder und lehnt Unsinn ab.

## 4. Je eine Zeile in den Listen

| Liste                          | Zeile                                                                    |
| ------------------------------ | ------------------------------------------------------------------------ |
| `packages/app/src/games.ts`    | `{ id, name, tagline, load: () => import('./games/<spiel>/entry.tsx') }` |
| `packages/lab/src/games.ts`    | `<spiel>: runLab` aus `@<spiel>/lab`                                     |
| `packages/server/src/games.ts` | `driverFor(<spiel>Game, { levels, defaultLevel, resources })`            |

## 5. Die App

`packages/app/src/games/<spiel>/`: `entry.tsx` (Wrapper `game-root <spiel>`, lädt `styles.css`),
`<Spiel>App.tsx` mit `GameProps` (`onHome`, `invite`), `components/`, `session/`, `styles.css`.

- **Styles:** Alle Regeln des Spiels stehen unter `.<spiel> …`, damit Spiele einander nicht
  überschreiben. Farben und Muster kommen aus `styles.css` (Tischblau, Karopapier, Zilla Slab,
  Kalam). Variablen für Karten oder Würfel gehören in die Datei des Spiels.
- **Gemeinsame Teile** aus `src/ui/`: `Choices`, `TempoChoice`, `GameMenu`, `Page` (Regeln,
  Statistik), `StatsTable`, `SessionSheet`. Eine Seite „Regeln“ und eine „Statistik“ hat jedes
  Spiel.
- **Speicher:** `createStore('<spiel>')` aus `core`, Schlüssel `<spiel>.<name>.v1`. Neue Schlüssel
  nehmen „Daten importieren“ und den Export der alten Apps automatisch mit, wenn das Spiel in
  `GAMES` steht.
- **Online:** `online/OnlineRoom.tsx` übernimmt Verbindung, Lobby und Kopfzeile. Das Spiel liefert
  `useTable` (macht aus `update`-, `scored`- und `preview`-Nachrichten seinen Tisch) und
  `renderPlay`. Die Nutzlast ist im Protokoll `unknown`; das Spiel liest sie mit seinen Typen.
- **Profile und Zusatzdateien** (Stufen, Tabellen) liegen unter `packages/app/public/<spiel>/`
  und kommen vom Labor; der Service Worker legt alles in den Cache (Muster `**/*.{…,json,bin}`
  in `vite.config.ts`).

## 6. Der Server

`driverFor` macht aus dem Modul einen `Driver` ohne Typparameter, mit dem Raum und Hub arbeiten:

- `levels`: die Stufen, die der Gastgeber wählen kann (`{ id, label, profile }`).
- `resources`: Daten, die Bots brauchen. Sie werden **je Worker einmal** beim ersten Zug geladen
  (Kniffel: `optimal.bin`), der Hauptthread lädt sie nie.
- `parsePreview?`: eine Anzeige für die anderen (Kniffel: gehaltene Würfel); sie ändert nichts am
  Spiel.
- Der Server prüft Aktionen nicht selbst, sondern mit `parseAction` des Moduls und `legalActions`.
  Zufall gibt es nur dort: Clients schicken **Absichten**, nie Ergebnisse.

## 7. Labor, Regeln, Doku

- Profile und Messungen: `npm run lab -- <spiel> simulate|tournament …`. Wer eigene Befehle
  braucht, legt sie in `packages/games/<spiel>/lab` und ruft sie über `runLab(argv, resultsDir)`
  auf (siehe Blanko, Kniffel).
- `docs/<spiel>/regeln.md`, mindestens ein ADR für Entscheidungen, Laborberichte unter `labor/`.
- Referenzausgaben für das neue Spiel in `test-data/reference` aufnehmen
  (`node scripts/reference.mjs update …` mit ausdrücklichem Grund).

## Checkliste

- [ ] Engine mit Tests, Zufall nur über `Rng`, Sicht ohne verdeckte Information
- [ ] `game.ts` und `game.test.ts`, `parseAction` prüft jedes Feld
- [ ] Zeile in `games.ts` der App, des Labors und des Servers; Workspaces eingetragen
- [ ] `entry.tsx`, `styles.css` unter `.<spiel>`, Regeln, Statistik, „Spiele“-Knopf
- [ ] Online: `useTable` und `renderPlay`, Raum mit zwei Menschen und einem Bot gespielt
- [ ] `npm run check` grün, ADR geschrieben, README „Stand“ aktualisiert
