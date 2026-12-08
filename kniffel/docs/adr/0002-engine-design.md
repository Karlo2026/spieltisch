# ADR 0002: Aufbau der Engine

**Status:** angenommen (Phase 2)

## Entscheidungen

- **Reducer wie in Blanko:** `applyAction(state, action, rng)` liefert `{ state, events }` und
  verändert nichts. Es lehnt alles ab, was nicht in `legalActions` steht.
- **Zufall nur aus dem übergebenen `Rng`** (`rng.ts` unverändert aus Blanko).
- **Halten gehört zur Wurf-Aktion** (`{ type: 'roll', held }`), nicht zum Zustand. Was gerade
  angetippt ist, ist Sache der Oberfläche. Würfel behalten ihre Position, damit die App sie
  animieren kann.
- **Keine Spielersicht:** Bei Kniffel ist nichts verdeckt, Bots dürfen den ganzen Zustand sehen.
- **`possibleEntries`** ist die eine Stelle, die sagt, wohin ein Wurf mit wie vielen Punkten darf.
  `legalActions`, der Reducer und die Vorschau im Block nutzen sie.
- **Die Regeln liegen im Zustand** (`state.rules`, Vorgabe `RULES`), damit jede Variante testbar
  ist, ohne globale Werte zu ändern.
- **Gestrichen ist ein Eintrag mit 0 Punkten**; ein freies Feld ist `null`.
- **`scoreGame(state, rng?)`:** `rng` braucht nur die Variante mit Losentscheid.
- **`startGame(config, rng)`:** Ohne `starter` in der Konfiguration wird gelost.

## Folgen für später

Der OptimalBot (Phase 5) rechnet nur für die gewählten Regeln. Wird `extraKniffelBonus` oder
`joker` eingeschaltet, braucht seine Tabelle den zusätzlichen Merker und muss neu berechnet werden.

## Geprüft durch

Jede Regel, jeder Schalter und jede Annahme hat mindestens einen Test. Dazu kommen Partien mit
Zufallszügen über 1000 Seeds für jede Spielerzahl von 1 bis 6; nach jedem Zug wird geprüft, dass
kein Feld überschrieben wird, die Summen stimmen und jeder nach genau 13 Zügen fertig ist.

## Abhängigkeiten

Keine.
