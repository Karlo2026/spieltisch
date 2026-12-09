# ADR 0001: Monorepo und Werkzeuge

**Status:** angenommen (Phase 1)

## Kontext

Engine, Bots und Simulation sollen auf dem Mac (Node) und im Browser identisch laufen. Der Code
soll streng typisiert, getestet und frei von totem Code sein. Vorbild ist das Blanko-Repo.

## Entscheidungen

- **Aufbau und Konfiguration wie in Blanko:** npm-Workspaces, `tsconfig.base.json`,
  `eslint.config.js`, Prettier, `.editorconfig` und knip sind unverändert übernommen.
- **Pakete werden als TypeScript-Quelltext genutzt** (`exports` → `src/index.ts`), ohne eigenen
  Build-Schritt. Node ≥ 24 entfernt Typen selbst; deshalb `erasableSyntaxOnly` und Importe mit
  `.ts`-Endung.
- **TypeScript 6.0:** typescript-eslint unterstützt TypeScript 7 noch nicht.
- **Neues Paket `sim`:** Simulieren und Auswerten liegt getrennt vom Labor, weil die App dieselbe
  Rechnung im Browser braucht. Gleicher Seed muss an beiden Orten dieselben Zahlen liefern.
- **Noch leere Pakete** (in Phase 1 `engine`, `bots`, `sim`, `lab`) haben weder `exports` noch `typecheck` und laufen mit
  `--passWithNoTests` bzw. `--no-error-on-unmatched-pattern`. Die Schalter fallen weg, sobald dort
  Code liegt. Abhängigkeiten zwischen den Paketen werden erst eingetragen, wenn sie genutzt werden.
- **Später:** `protocol` und `server` in der Mehrspieler-Phase; PWA, Schriften und der
  GitHub-Pages-Workflow mit der App (Phase 6).

## Abhängigkeiten und ihre Begründung

| Paket                              | Warum                                           |
| ---------------------------------- | ----------------------------------------------- |
| `typescript`                       | Typprüfung im Strict-Modus                      |
| `vitest`                           | Testläufer, braucht keinen Build                |
| `eslint`, `@eslint/js`             | statische Prüfung                               |
| `typescript-eslint`                | typgestützte Regeln                             |
| `prettier`                         | einheitliche Formatierung                       |
| `knip`                             | findet tote Dateien, Exporte und Abhängigkeiten |
| `react`, `react-dom`               | Oberfläche der App (vom Auftrag vorgegeben)     |
| `vite`, `@vitejs/plugin-react`     | Dev-Server und statischer Build der App         |
| `@types/react`, `@types/react-dom` | Typen für React                                 |
