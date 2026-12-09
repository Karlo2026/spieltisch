# ADR 0003: Gemeinsamer Kern (Phase 3)

## Entscheidung

Was beide Spiele gleich tun, steht jetzt einmal da. Was sich unterscheidet, bleibt im Spiel.

### `@spieltisch/core`

| Datei          | Inhalt                                                                                    | Vorher                                 |
| -------------- | ----------------------------------------------------------------------------------------- | -------------------------------------- |
| `rng.ts`       | Rng (sfc32), `shuffle`                                                                    | je Engine, byte-gleich                 |
| `placement.ts` | Platzierungspunkte je Platz; allein am Tisch 0 (Kniffel-Fassung)                          | je Engine                              |
| `elo.ts`       | Bradley-Terry-Schätzung `fitElo`, `pairwiseWins` über Reihenfolgen                        | Blanko-Labor, Kniffel-`sim`            |
| `rating.ts`    | Spielerwertung (ADR 0007 der Spiele): Faktor 40/80, paarweise, Leiter-Wahl, nächste Stufe | je App                                 |
| `store.ts`     | `createStore(spiel)` mit Schlüssel `<spiel>.<name>.v1`                                    | Kniffel-App; Blanko hat andere Formate |
| `game.ts`      | `GameModule`, `BotSeat`, `SimKit`, `playMatch`                                            | neu                                    |

Die Wertung zählt in `played`; Blanko speichert `rounds`, Kniffel `games`. Die Apps rechnen an
der Grenze um, **die gespeicherten Formate bleiben unverändert**. Gleichstand: `places` mit
gleicher Zahl zählt halb (Kniffel); Blanko hat keine Gleichstände, weil es sie per Rng löst.

### `GameModule`

Kennung, Name, Spielerzahl, `start`, `legalActions`, `apply` (Reducer mit Ereignissen), `viewOf`,
`current`, `isOver`, `score` (mit `ranking`, `places`, `placementPoints`), `parseAction`,
`parseProfile`, `botSeat`, `builtinIds` und `sim` (Kennzahlen). Das Modul liegt in
`games/<spiel>/bots/src/game.ts`, weil es Bots braucht und `bots → engine` schon gilt.

- **Bot-Platz:** `BotSeat.choose` und `observe`. Blankos Gedächtnis mit Vergessen steckt im Platz;
  `playMatch` ruft nach jedem Zug `observe` für die Plätze von 0 an auf. Das ist genau die
  Reihenfolge, in der Blankos `playRound` den Zufall verbrauchte, deshalb sind die Ausgaben
  byte-gleich.
- **Zuglimit:** `stalled` ist optional und nur für Simulationen; Blanko bricht nach 1000 Zügen ab.
- **Nicht in Phase 3:** Profile-Dateien und Zusatzdateien (`optimal.bin`) bleiben bei den Apps und
  Laboren; sie ziehen in Phase 4 in den Aufbau der einen App.
- Ein winziges Testspiel (`core/src/test-game.ts`, nur für Tests) belegt, dass `playMatch` und
  `sim` ohne Sonderfälle auskommen.

### `@spieltisch/sim` und `@spieltisch/lab`

- `sim`: Pakete zu 100 Partien mit abgeleiteten Seeds, Besetzung (`fixed`, `rotating`),
  `simulation`, `tournament`, `runChunk`. Es kennt keine Spiele; jedes Spiel liefert über
  `SimKit` leere Zählung, Zusammenführen, Kennzahlen und „spiele und zähle eine Partie“.
  Das Ergebnis ist `command`, `options`, die Felder des Spiels, bei Turnieren `elo`; die
  Reihenfolge der Felder bestimmt `result.json` und blieb gleich.
- `sim/node` (eigener Einstieg, nicht für den Browser): Worker-Pool (`createRunner`,
  `serveChunks`), Profile-Ordner, Ergebnisdateien, `positiveInt`, `list`.
- `lab`: `npm run lab -- <spiel> <befehl>`, Ergebnisse unter `packages/lab/results/<spiel>/`.
  Die Befehle nur eines Spiels (`solve`, `analyze`, `tune`, `ladder`, `export`) bleiben in
  `games/<spiel>/lab` und werden über `runLab` aufgerufen. Eine Zeile je Spiel in
  `packages/lab/src/games.ts`.

### Gestrichen

Beide `elo.ts`, beide `rng.ts` samt Tests, Platzierungspunkte der Engines, Blankos
`chunk/line-up/entrant/parallel/stats` im Labor, Kniffels ganzes Paket `@kniffel/sim`, beide
Worker-Pools und Profile-Speicher, Kniffels `playGame` (Blanko behält `playRound` als dünne
Hülle um `playMatch`, die Rollouts brauchen das Zuglimit je Aufruf).

## Abweichungen

- **`games/<spiel>/lab` bleibt** (der Zielaufbau kennt nur `engine` und `bots`). Dorthin gehören
  die Befehle eines einzelnen Spiels; zusammen mit `lab` in `packages/` wäre das eine
  Abhängigkeit von `lab` auf die Spiele und zurück.
- **Fehlermeldung beim Turnier** ist für beide Spiele „mindestens zwei Profile und zwei Spieler“.
- **Rundungsdetail:** Die Spielerwertung summiert in Blanko in anderer Reihenfolge als zuvor
  (nach Platz statt nach Rangfolge). Das kann die letzte Nachkommastelle verändern, nicht die
  angezeigte Zahl.

## Abnahme

- `npm run check` grün.
- Referenzausgaben im neuen Aufbau (`--layout neu`): 45 von 45 Vergleichen byte-gleich (Blanko 22, Kniffel 23).
