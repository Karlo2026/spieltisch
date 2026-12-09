# ADR 0002: Umzug mit Geschichte (Phase 2)

## Entscheidung

Beide Repos sind mit ganzer Geschichte im neuen Repo. Weg: je ein frischer Klon, mit
`git filter-repo --force --to-subdirectory-filter <spiel>` in einen Unterordner verschoben, dann
`git merge --allow-unrelated-histories` in `spieltisch`. Danach drei Umbau-Commits per `git mv`.
Die Geschichte hat 40 Commits (1 Wurzel, 27 Blanko, 10 Kniffel, 2 Merges). Autor ist durchgehend
`Karlo2026`. `git log --follow packages/games/blanko/engine/src/rules.ts` reicht bis „Engine:
Regeln, Spielzustand, Sicht pro Spieler und Wertung“ zurück.

## Zwischenaufbau

```
packages/games/blanko/{engine,bots,lab,app}
packages/games/kniffel/{engine,bots,sim,lab,app}
packages/protocol, packages/server        (noch Blanko)
docs/blanko, docs/kniffel                 (regeln.md, adr/, labor/, alte README)
```

- Eine Wurzel: `package.json` (Workspaces über alle elf Pakete), `tsconfig.base.json`,
  `eslint.config.js`, `knip.json`, Prettier, `.editorconfig`, `.gitignore`, `package-lock.json`.
- Befehle: `npm run lab:blanko -- …`, `npm run lab:kniffel -- …`, `npm run server`.
- Die Workflows der alten Repos liegen als `docs/<spiel>/pages.alt.yml` bereit, Kniffels
  Wurzel-`package.json` als `docs/kniffel/package.alt.json`. Beides fließt in Phase 4 ein.
- Paketnamen und Importe sind unverändert.

## Änderungen am Verhalten

Keine. Angepasst wurden nur Pfade: `extends` in den tsconfigs, der Profilpfad im Server und seinen
Tests (`games/blanko/app/public/profiles.json`), `results` in den Ignorierlisten.

Zwei Abweichungen vom reinen Umzug:

1. **Lint-Fehler im Großmeister** (`grandmaster-bot.ts`): die überflüssige Prüfung
   `view.dice === null` entfernt, die oben schon abgefangen wird. Das Verhalten ist gleich.
2. **Blankos `export`** ist nicht in den Referenzen (siehe ADR 0001), es lief zu lange.

## Gestrichen

`.Rhistory` (2 leere Dateien), die doppelten Konfigurationsdateien (byte-gleich) und beide
`package-lock.json` der alten Repos.

## Abnahme

- `npm run check` grün.
- Beide Apps bauen (`npm run build -w @blanko/app -w @kniffel/app`).
- `node scripts/reference.mjs check --repo . --layout zwischen`: 45 von 45 Vergleichen `ok`
  (Blanko 22, Kniffel 23, einschließlich Prüfsummen von `profiles.json` und `optimal.bin`).
- Veröffentlicht wurde nichts, die alten Apps laufen unverändert.

## Folge

Die Kniffel-Referenzen stammen von `04d80b9`. Der Umzug enthält zusätzlich den Großmeister-Commit
(`2f34af1` im alten Repo). Die Ausgaben sind trotzdem gleich geblieben.
