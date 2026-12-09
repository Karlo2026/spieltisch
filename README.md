# Spieltisch

Blanko und Kniffel in einer App mit einem Mehrspieler-Server; später sollen weitere Spiele
dazukommen. Nur zur privaten Nutzung.

## Stand

- Phase 2 „Umzug mit Geschichte“ ([ADR 0002](docs/adr/0002-umzug-mit-geschichte.md)): beide Spiele mit ganzer Geschichte unter `packages/games/<spiel>/`, gemeinsame Wurzelkonfiguration. Zwischenstand: zwei Apps, zwei Labore.
- Phase 1 „Bestandsaufnahme und Referenzausgaben“: Plan und Bestandsliste in
  [ADR 0001](docs/adr/0001-bestandsaufnahme-und-plan.md), Referenzausgaben beider Spiele in
  `test-data/reference/`. Das Repo enthält noch keinen Code; die Spiele ziehen in Phase 2 ein.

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

`--layout neu` gilt für den Aufbau von Spieltisch. `update` nimmt die Referenzen neu auf; das
geschieht nur mit ausdrücklichem Grund und steht dann im ADR.
