# Erste Messung (Phase 4)

Gemessen mit den Regeln aus [`docs/regeln.md`](../regeln.md).

## Endsumme allein am Tisch

`npm run lab -- simulate --seats <profil> --games 100000 --seed 1`

| Profil         | Ø Endsumme   | Median | Streuung | Bonus  | Kniffel |
| -------------- | ------------ | ------ | -------- | ------ | ------- |
| `basis`        | 218,3 ± 0,13 | 214    | 41,7     | 34,2 % | 29,6 %  |
| `basis-getunt` | 221,6 ± 0,13 | 218    | 40,8     | 34,7 % | 30,7 %  |

`basis-getunt` stammt aus `tune --profile basis --generations 40 --candidates 12 --games 4000
--seed 1 --save`. Drei Generationen brachten einen bestätigten Fortschritt, danach keine mehr: Mit
diesen Faustregeln ist etwa hier Schluss.

## Turniere

`tournament --games 40000 --seed 2` (4 Spieler) und `--players 2 --games 20000 --seed 3`

| Profil         | Elo (4 Spieler) | Elo (2 Spieler) | Ø Endsumme |
| -------------- | --------------- | --------------- | ---------- |
| `basis-getunt` | 1954            | 1952            | 222        |
| `basis`        | 1935            | 1938            | 218        |
| `gierig`       | 1526            | 1530            | 145        |
| `zufall`       | 586             | 580             | 46         |

**Glück:** Bei einer Streuung von 41 Punkten schlägt selbst `gierig` mit 77 Punkten weniger im
Schnitt den RuleBot noch in rund jedem zwölften Zweikampf (Elo-Abstand gut 400). Feine
Stärkeunterschiede brauchen deshalb viele Partien.

## Beobachtungen an `basis-getunt`

- Die Runden werden immer magerer: 23,9 Punkte in Runde 1, 8,1 in Runde 13.
- Gestrichen wird vor allem Kniffel (69 %), Viererpasch (36 %) und Große Straße (28 %).
- Straßen, Full House und Chance werden früh belegt, Viererpasch und Kniffel spät.
- Die Chance wird oft schon in den ersten Runden verbraucht. Das ist vermutlich ein Fehler der
  Faustregeln; der OptimalBot wird es zeigen.
