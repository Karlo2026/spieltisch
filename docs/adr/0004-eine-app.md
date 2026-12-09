# ADR 0004: Eine App (Phase 4)

## Entscheidung

`@spieltisch/app` ersetzt die beiden Apps. Die Startseite ist die Spieleauswahl; jedes Spiel
behält seine Start-, Spiel-, Regel- und Statistikseite.

```
packages/app/
  index.html, vite.config.ts, public/{icons, blanko/profiles.json, kniffel/{profiles.json, optimal.bin}}
  src/
    main.tsx, App.tsx (Hülle), Home.tsx, ImportPage.tsx
    games.ts          eine Zeile je Spiel (Name, Beschreibung, Lader)
    styles.css        gemeinsame Gestaltung
    ui/               Choices, TempoChoice, GameMenu, Page, StatsTable, SessionSheet
    games/<spiel>/    entry.tsx, <Spiel>App.tsx, components/, session/, styles.css
```

- **Laden:** `games.ts` lädt ein Spiel mit `import()` samt seinem Stylesheet (zwei Chunks, rund
  50 kB). Der Service Worker legt trotzdem alles in den Cache, auch das ungeöffnete Spiel,
  beide `profiles.json` und `kniffel/optimal.bin` (1 MiB, Grenze auf 4 MiB angehoben).
- **Gemeinsame Teile** (jeweils nur einmal): Auswahlknöpfe (`Choices`), Tempo, Menü-Gerüst,
  Seitenrahmen mit „Zurück“ (Regeln, Statistik), Statistiktabelle, Sitzungszettel. Je Spiel
  bleiben Tempo-Werte (Blanko `flightMs`, Kniffel `rollMs`) und der Inhalt der Seiten.
- **Styles:** `styles.css` enthält, was in beiden Dateien gleich war (33 Regeln), die gemeinsamen
  Farben und Muster, den Hauptknopf (`.main-button.primary` ersetzt Blankos `.knock`) und die
  Spieleauswahl. Alles Übrige liegt unter `.blanko` bzw. `.kniffel` in `games/<spiel>/styles.css`,
  damit gleiche Klassennamen nicht kollidieren. Karten- und Würfelvariablen sind dort definiert.
- **Zurück:** Die Startseite jedes Spiels hat „Spiele“. Kniffels Menü hat „Spieleauswahl“; die
  Partie bleibt gespeichert, die Spieleauswahl zeigt dann „Kniffel weiterspielen“. Blanko speichert
  keine Sitzung, dort führt nur die Startseite zurück.
- **Zuletzt gespielt:** `spieltisch.zuletzt.v1`; das Spiel ist hervorgehoben und fokussiert.
- **Speicher-Schlüssel** `blanko.*.v1` und `kniffel.*.v1` sind unverändert; Kniffels Speicher
  läuft über `core.createStore`.
- **Einladung:** Ein Link mit `?raum=` öffnet bis Phase 5 Blanko; danach nennt der Server das Spiel.
- **Symbol:** `scripts/icons.mjs` zeichnet Kartenrücken und roten Würfel auf Tischblau ohne
  Bibliothek (Formen, 3×3-Überabtastung, PNG per `zlib`).

## Datenumzug

`localStorage` gehört zur Herkunft, nicht zum Pfad; im Browser sind die Daten der alten Apps im
Spieltisch schon da. Nur eine auf den Home-Bildschirm gelegte App hat einen eigenen, leeren
Speicher. Darum:

- Spieltisch: „Daten importieren“ (`core/transfer.ts`). Der Code ist `spieltisch1:` plus Base64
  von `{ v: 1, items }`. Der Import nimmt nur Einträge im Schema `<spiel>.<name>.v1` mit Spielen aus
  der Liste an und schreibt erst, wenn alles gültig ist.
- Alte Apps: „Umgezogen“ mit Link und „Daten exportieren“ liegen als Patch in `docs/umzug/`,
  **nicht angewendet**. Die Patches sind gegen `30189a9` (Blanko) und `1737d36` (Kniffel) gemacht.

## Abnahme

- Im Browser bei 375 × 812 und 375 × 667: eine Kniffel-Partie ganz gespielt, eine Blanko-Runde
  gespielt, zwischen den Spielen gewechselt, nach dem Neuladen fortgesetzt, nach dem Stoppen des
  Servers (Service Worker) in beiden Spielen offline weitergespielt. Export in der alten
  Kniffel-App, Import im Spieltisch.
- Nicht geprüft: ein echtes iPhone und die Blanko-Seite „Online spielen“ (Server fehlt bis Phase 5).
- `npm run check` grün, Referenzausgaben byte-gleich.
