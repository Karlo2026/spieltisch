# ADR 0005: Angleichung an Kniffel Phase 9

## Anlass

Nach dem Umzug (ADR 0002) ist das alte Kniffel-Repo weitergegangen:

- `ae66152` „Phase 9: Großmeister gemessen und weggelassen“: ADR 0009 und ein Laborbericht. Der
  Großmeister kommt gegen den OptimalBot auf 50,3 % Siegquote (etwa 2 Elo) und bekommt keine Stufe.
- `1737d36` „Doku: Online-Mehrspieler entfällt“: README, ADR 0001 und ADR 0006.
- Der Großmeister-Commit `2f34af1` (Zwischenstand, den ich vor dem Umzug im alten Repo gemacht
  hatte) liegt dort nur noch auf dem Zweig `grossmeister-versuch`; `main` wurde auf `04d80b9`
  zurückgesetzt.

## Entscheidung

Der Spieltisch folgt dem alten `main`:

- Der Großmeister-Code von Kniffel ist entfernt (`grandmaster-bot.ts`, `grandmaster/`, der
  Profiltyp `grandmaster`, die Profile `gm-a`, `gm-b`, `grossmeister`). Das ist die Umkehr von
  `2f34af1`; `profile.ts` ist wieder wie in `04d80b9`.
- `docs/kniffel/` hat ADR 0009, den Laborbericht und die Änderungen an README, ADR 0001 und
  ADR 0006 aus dem alten Repo.
- **Phase 8 des Auftrags (Kniffel Großmeister) entfällt**, die Frage ist mit ADR 0009 beantwortet.
- Blankos Großmeister (IsmctsBot mit Gegnerlesen) bleibt; er ist ein anderes Verfahren.

Die Geschichte bleibt, wie sie ist: `2f34af1` steht im Spieltisch-Verlauf, weil ein Force-Push
ausgeschlossen ist. Die Umkehr ist ein eigener Commit.

## Offen

Das alte Kniffel-Repo schreibt „Online-Mehrspieler entfällt“. Der Auftrag für Phase 5 nennt
„Kniffel online“. Das ist noch nicht entschieden.
