# Spieltisch

Blanko und Kniffel in einer App mit einem Mehrspieler-Server; später sollen weitere Spiele
dazukommen. Nur zur privaten Nutzung.

## Stand

- Phase 5 „Ein Server für alle Spiele“ ([ADR 0006](docs/adr/0006-ein-server-fuer-alle-spiele.md)):
  Blanko und Kniffel online über denselben Server, Einladungslinks öffnen das richtige Spiel;
  [Anleitung für neue Spiele](docs/neues-spiel.md). Der Render-Dienst ist noch nicht eingerichtet.
- Angleichung an das alte Kniffel-Repo ([ADR 0005](docs/adr/0005-angleichung-an-kniffel-phase-9.md)):
  Kniffels Großmeister ist weggelassen (ADR 0009 unter `docs/kniffel/adr/`), Phase 8 entfällt.
- Phase 4 „Eine App“ ([ADR 0004](docs/adr/0004-eine-app.md)): `@spieltisch/app` mit Spieleauswahl,
  beiden Spielen (erst beim Öffnen geladen), gemeinsamen Bildschirmteilen und Stilen, „Daten
  importieren“ und einem Workflow für GitHub Pages. Der Blanko-Server ist noch Blanko-spezifisch.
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
`packages/lab/results/<spiel>/`). `update` nimmt die Referenzen neu auf; das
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
  app/       die eine PWA: Spieleauswahl, ui/ (gemeinsame Teile), games/<spiel>/ (Bildschirme je Spiel)
  protocol/  Nachrichten des Blanko-Servers (wird in Phase 5 allgemein)
  server/    Blanko-Server (wird in Phase 5 allgemein)
  games/<spiel>/
    engine/  Regeln und Zustand
    bots/    Bots, Profile, Spielmodul (game.ts) und Kennzahlen für die Simulation
    lab/     Befehle nur für dieses Spiel, Profile
```

Abhängigkeiten zeigen nach innen: `bots → engine → core`, `sim → core`, `lab → games/*/lab →
sim`. Kein Spiel hängt von einem anderen ab.

## App aufs iPhone

Die App liegt unter `https://karlo2026.github.io/spieltisch/`. In Safari öffnen, Teilen-Knopf,
„Zum Home-Bildschirm“. Danach läuft sie ohne Netz; beide Spiele samt Profilen und Kniffels
Bot-Tabelle sind im Cache.

Daten aus den alten Apps: Eine auf den Home-Bildschirm gelegte App hat ihren eigenen Speicher
und startet leer. In der alten App „Daten exportieren“ (siehe `docs/umzug/`), im Spieltisch auf
der Startseite „Daten importieren“ und den Code einfügen.

Lokal: `npm run dev -w @spieltisch/app` (Entwicklung), `npm run build -w @spieltisch/app` und
`npm run preview -w @spieltisch/app` (Bau, mit Service Worker). Symbole: `node scripts/icons.mjs`.

**GitHub-Einstellungen für Pages:** Repository → Settings → Pages → _Build and deployment_ →
_Source_: **GitHub Actions**. Der Workflow `.github/workflows/pages.yml` testet, baut und
veröffentlicht bei jedem Push auf `main`.

## Mehrspieler-Server und Render

Ein Server für alle Spiele (`packages/server`, Protokoll in `packages/protocol`). Jeder Raum hat
ein Spiel, das beim Erstellen festgelegt wird. Einladungen sind Links `…/spieltisch/?raum=CODE`;
beim Beitreten nennt der Server das Spiel, und die App öffnet es.

```bash
npm run server
```

Lokal auf Port 10000. Für die App lokal `VITE_SERVER_URL=ws://localhost:10000` in
`packages/app/.env.local` setzen (ist ignoriert).

**Auf Render veröffentlichen:**

1. render.com → _New_ → _Web Service_, Repository `karlo2026/spieltisch` verbinden, Branch `main`.
2. Einstellungen:

   | Feld          | Wert                               |
   | ------------- | ---------------------------------- |
   | Runtime       | Node                               |
   | Build-Befehl  | `npm ci`                           |
   | Start-Befehl  | `node packages/server/src/main.ts` |
   | Health Check  | `/health`                          |
   | Instance Type | Free                               |

   Node ≥ 24 kommt aus `engines` der `package.json`; sonst `NODE_VERSION=24` setzen. `PORT` setzt
   Render selbst. Der erlaubte Origin bleibt `https://karlo2026.github.io`.

3. GitHub → Settings → Secrets and variables → Actions → _Variables_: `SPIELTISCH_SERVER_URL`
   mit der Adresse des Dienstes, etwa `wss://spieltisch-xxxx.onrender.com`.
4. Den Workflow „App veröffentlichen“ neu starten. Danach zeigt die App „Online spielen“.
5. Erst wenn das läuft, den alten Blanko-Dienst in Render abschalten.

Der Gratis-Plan schläft nach 15 Minuten ohne Verbindung; das erste Verbinden weckt ihn (bis zu
einer Minute), die App zeigt solange „Server wird geweckt …“.
