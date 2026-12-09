# Spieltisch

Blanko und Kniffel in einer App mit einem Mehrspieler-Server; später sollen weitere Spiele
dazukommen. Nur zur privaten Nutzung.

## Stand

- Phase 3 „Gemeinsamer Kern“ ([ADR 0003](docs/adr/0003-gemeinsamer-kern.md)): `core`, `sim` und
  `lab` gemeinsam für beide Spiele; beide erfüllen `GameModule`. Es gibt noch zwei Apps und einen
  Blanko-Server.
- Phase 2 „Umzug mit Geschichte“ ([ADR 0002](docs/adr/0002-umzug-mit-geschichte.md)): beide Spiele mit ganzer Geschichte unter `packages/games/<spiel>/`, gemeinsame Wurzelkonfiguration. Zwischenstand: zwei Apps, zwei Labore.
- Phase 1 „Bestandsaufnahme und Referenzausgaben“: Plan und Bestandsliste in
  [ADR 0001](docs/adr/0001-bestandsaufnahme-und-plan.md), Referenzausgaben beider Spiele in
  `test-data/reference/`.

Die alten Repos laufen unverändert weiter:
[blanko](https://github.com/karlo2026/blanko) und [kniffel](https://github.com/karlo2026/kniffel).

## Referenzausgaben

Nach jedem Umbau müssen die Laborausgaben beider Spiele byte-gleich herauskommen:

```bash
node scripts/reference.mjs check --repo <Ordner> --layout alt --spiel blanko
```

```bash
node scripts/reference.mjs check --repo <Ordner> --layout alt --spiel kniffel
```

`--layout neu` gilt für den Aufbau ab Phase 3 (`npm run lab -- <spiel> …`, Ergebnisse unter
`packages/lab/results/<spiel>/`); `zwischen` für den Aufbau nach Phase 2. `update` nimmt die Referenzen neu auf; das
geschieht nur mit ausdrücklichem Grund und steht dann im ADR.

## Befehle

```bash
npm run check
```

```bash
npm run lab -- blanko tournament --profiles basis,anfaenger,zufall --games 2000
```

```bash
npm run lab -- kniffel simulate --seats optimal,gierig --games 10000
```

`npm run lab -- <spiel> --help` zeigt die Befehle eines Spiels (Kniffel `solve`, Blanko `analyze`
gibt es nur dort).

## Aufbau

```
packages/
  core/      Rng, Mischen, Platzierungspunkte, Elo, Spielerwertung, Speicher, GameModule
  sim/       Pakete und Seeds, Besetzung, Simulation, Turnier (Node und Browser);
             sim/node: Worker-Pool, Profile-Ordner, Ergebnisdateien
  lab/       eine Kommandozeile für alle Spiele
  protocol/  Nachrichten des Blanko-Servers (wird in Phase 5 allgemein)
  server/    Blanko-Server (wird in Phase 5 allgemein)
  games/<spiel>/
    engine/  Regeln und Zustand
    bots/    Bots, Profile, Spielmodul (game.ts) und Kennzahlen für die Simulation
    lab/     Befehle nur für dieses Spiel, Profile
    app/     die App des Spiels (wird in Phase 4 zu einer)
```

Abhängigkeiten zeigen nach innen: `bots → engine → core`, `sim → core`, `lab → games/*/lab →
sim`. Kein Spiel hängt von einem anderen ab.
