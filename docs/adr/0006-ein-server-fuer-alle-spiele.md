# ADR 0006: Ein Mehrspieler-Server für alle Spiele (Phase 5)

## Entscheidung

Blankos Server und Protokoll sind verallgemeinert. Jeder Raum hat ein Spiel, das beim Erstellen
festgelegt wird; Kniffel läuft damit online. Der Wunsch „Online-Mehrspieler entfällt“ aus dem
alten Kniffel-Repo gilt im Spieltisch nicht: Kniffel online ist ausdrücklich gewollt.

### Protokoll (`@spieltisch/protocol`)

Die Hülle ist für alle Spiele gleich und kennt nur `core`:

- Client → Server: `create { game, name }`, `info { room }`, `join`, `resume`, `addBot`,
  `removeBot`, `setLevel`, `start`, `next`, `action { action }`, `preview { data }`, `ping`.
  `nextRound` heißt jetzt `next`.
- Server → Client: `roomInfo`, `joined { game, … }`, `lobby { game, minPlayers, maxPlayers, … }`,
  `update { names, totals, round, view, events, legal }`, `scored { score }`, `preview`, `error`.
- Die Nutzlast des Spiels (`view`, `events`, `legal`, `score`, `action`, `data`) ist `unknown`.
  Aktionen prüft `GameModule.parseAction` auf dem Server, die App liest die Nutzlast mit den
  Typen ihres Spiels.

### Server (`@spieltisch/server`)

- `driver.ts`: `driverFor(module, { levels, defaultLevel, resources, parsePreview? })` macht aus
  einem `GameModule` einen Treiber ohne Typparameter. Raum und Hub rufen nur ihn auf.
- `room.ts`: Reducer wie bisher, aber ohne Wissen über ein Spiel. Lobby, Plätze, Bots auffüllen,
  Stufenwahl, Gastgeber-Rechte, Vertretung eines abwesenden Menschen nach 60 s, „Zurück an den
  Tisch“, Wertung und Sitzung (`Scoreboard` aus `core`).
- `hub.ts`: Räume, Raumcodes, Drosselung (40 Nachrichten je 10 s), Aufräumen leerer Räume nach
  30 Minuten, Bot-Planung. Neu: `info` und die Wahl des Spiels beim Erstellen.
- `games.ts`: eine Zeile je Spiel. `main.ts` prüft den Origin (`https://karlo2026.github.io` und
  localhost).
- **Bot-Plätze mit Gedächtnis** (`Mind`): Der Raum hält je Platz einen `BotSeat` für `observe` und
  `perceive` und gibt dem Worker nur die gefilterte Sicht. `decide` im Worker ist zustandslos.
  Ein Mensch, für den ein Bot einspringt, bekommt einen Platz mit `attentive: true`, vergisst also
  nichts. Das ist Blankos bisheriges Verhalten.
- **Zufall nur auf dem Server.** Kniffel-Clients schicken `{ type: 'roll', held }` oder
  `{ type: 'score', category }`; ein Feld `dice` wird abgelehnt (`parseAction` kennt nur die
  erlaubten Felder).
- **Bots für Kniffel** laden `optimal.bin` je Worker einmal beim ersten Zug; der Hauptthread lädt
  sie nie (`BotSeat.decide` baut den Bot erst dann).
- **Halte-Vorschau** (optional): Der Spieler am Zug schickt `preview` mit den gehaltenen Würfeln,
  der Server gibt sie an die anderen weiter. Sie ändert nichts am Spiel.

### App

- `online/` gemeinsam: `Connection`, `OnlineStart`, `Lobby`, `OnlineRoom` (Verbindung, Lobby,
  Kopfzeile), `lookupRoom`. Das Spiel liefert `useTable` und `renderPlay`.
- Blanko: `BlankoOnline` mit dem bisherigen Tisch. Kniffel: `KniffelOnline` mit demselben
  `KniffelTable` wie gegen Bots; `use-online-match.ts` spielt Server-Ereignisse nacheinander ab
  (Würfel rollen, Einträge hervorgehoben) und sendet nur Absichten.
- Einladung: `…/spieltisch/?raum=CODE`. Die Hülle fragt den Server per `info`, welches Spiel dort
  läuft, öffnet es und übergibt den Code an dessen Online-Startseite.
- Die Spielerwertung und die Statistik zählen online nicht, wie bei Blanko.

## Nachtrag: Verlassen, Rauswerfen, Ersetzen

- `leave`: Wer den Raum endgültig verlässt, gibt den Platz frei (Lobby) oder lässt einen Bot auf
  demselben Platz mit demselben Namen und dem Wissen des Menschen weiterspielen (Spiel). War es
  der Gastgeber, geht das Amt an den nächsten Menschen. Sitzt kein Mensch mehr am Tisch, löscht
  der Hub den Raum sofort.
- `kick { seat }`: Nur der Gastgeber, nur gegen andere Menschen; wirkt wie `leave`. Der Entfernte
  bekommt „Du wurdest vom Gastgeber entfernt.“ und wird nicht neu verbunden.
- Automatisch: Wer 5 Minuten (`REPLACE_AFTER_MS`) nicht verbunden war, wird beim Aufräumen
  ersetzt, sofern noch jemand verbunden ist. Sind alle weg (etwa nach einem Neustart aller
  Handys), bleiben die Plätze bis zum Löschen nach 30 Minuten.
- Anzeige: In beiden Spielen steht „ist offline“ am Namen. Eine Leiste unter der Kopfzeile sagt,
  was dann passiert; der Gastgeber kann sofort „Durch Bot ersetzen“ (Lobby: „Entfernen“). In der
  Lobby und im Menü gibt es „Raum verlassen“.
- Layout: Die Knopfreihe der Kniffel-Startseite bricht auf schmalen Handys um, statt zu überlaufen.

## Abweichungen und Folgen

- `@blanko/protocol` heißt `@spieltisch/protocol`, `@blanko/server` heißt `@spieltisch/server`.
  Der alte Blanko-Dienst auf Render versteht das neue Protokoll nicht; die alte App unter
  `/blanko/` bleibt mit ihm kompatibel, solange beide unverändert bleiben.
- Der Kniffel-Spielstand `{ game, starter }` hieß vorher anders als Blankos `{ round, dealer }`.
  `core.Scoreboard` hat `{ round, first }`. Gespeicherte Kniffel-Partien werden beim Laden
  umgewandelt (`migrateBoard`).
- `validate.ts`, die Botnamen, `Scoreboard` und `chooseFirst` liegen jetzt in `core`.

## Abnahme

- `npm run check` grün; alle bisherigen Server- und Protokolltests von Blanko laufen weiter
  (22), dazu neue für Kniffel, das Testspiel, die Worker und `info`.
- Im Browser (zwei Fenster mit getrennter Herkunft, lokaler Server): eine ganze Kniffel-Partie mit
  zwei Menschen und einem Bot bis zur Wertung und zur nächsten Partie, „Zurück an den Tisch“ nach
  Neuladen, Einladung per Link öffnet das richtige Spiel (Kniffel und Blanko), eine Blanko-Runde
  online begonnen, geklopft.
- Nicht geprüft: Render (kein Dienst eingerichtet), ein echtes iPhone, die Vertretung nach 60 s
  im Browser (nur in Tests), die Blanko-Wertung im Browser bis zur nächsten Runde.
