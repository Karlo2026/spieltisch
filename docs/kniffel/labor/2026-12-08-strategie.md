# Strategiebericht (Phase 5)

Grundlage ist der OptimalBot, also das rechnerisch beste Spiel auf die höchste Endsumme, nach den
Regeln aus [`docs/regeln.md`](../regeln.md). Zahlen aus `simulate --seats optimal --games 100000`
und `analyze --profile basis-getunt --games 3000` (Seed 1).

## Was perfektes Spiel bringt

- **245,9 Punkte** im Schnitt (berechnet: 245,87), Median 247, Streuung 40.
- Bonus in **69 %** der Partien, Kniffel in 32 %.
- Zum Vergleich: der getunte RuleBot 222, `gierig` 145.

## Merksätze

1. **Der Bonus ist der Kern.** Der OptimalBot holt ihn in 69 % der Partien, der RuleBot nur in 35 %.
   Das ist der größte Unterschied zwischen beiden.
2. **Streichen: zuerst Kniffel (68 %), Viererpasch (39 %), Große Straße (18 %), dann Einser (9 %).**
   Zweier bis Sechser werden fast nie gestrichen (unter 1,5 %).
3. **Die Chance ist ein Puffer für jede Runde.** Sie verteilt sich gleichmäßig über alle Runden,
   bringt im Schnitt 22,3 Punkte und wird nie gestrichen. Die Vermutung aus Phase 4, der RuleBot
   verbrauche sie zu früh, war so nicht richtig.
4. **Viererpasch und Kniffel bis zum Schluss offen halten.**
5. **Alle Runden zählen fast gleich:** rund 19 bis 21 Punkte bis Runde 11, erst die letzten beiden
   fallen ab (17 und 12).

## Wo der RuleBot Punkte liegen lässt

Zusammen 24,4 Punkte je Partie.

| Art                 | Punkte je Partie |
| ------------------- | ---------------- |
| Halten nach Wurf 1  | 9,8              |
| Halten nach Wurf 2  | 7,5              |
| Falsches Feld       | 6,0              |
| Zu früh eingetragen | 1,1              |

Gut zwei Drittel gehen beim Halten verloren. Beim Eintragen ist am teuersten: Große Straße
gestrichen statt Viererpasch, und Dreierpasch genommen statt Sechser oder Fünfer.

## Die Leiter

`export --games 100000 --seed 2`, Turnier zu viert unter den zehn Sprossen.

| Sprosse   | Stufe    | Elo  | Ø Endsumme |
| --------- | -------- | ---- | ---------- |
| leiter-01 | Anfänger | 1180 | 142        |
| leiter-02 |          | 1257 | 155        |
| leiter-03 |          | 1338 | 170        |
| leiter-04 | Mittel   | 1412 | 183        |
| leiter-05 |          | 1488 | 197        |
| leiter-06 |          | 1560 | 211        |
| leiter-07 | Stark    | 1626 | 224        |
| leiter-08 |          | 1682 | 234        |
| leiter-09 |          | 1717 | 241        |
| leiter-10 | Meister  | 1741 | 246        |

## Wie viel ist Glück?

Zweikämpfe über 40.000 Partien:

| Paarung                    | Siegquote des Ersten |
| -------------------------- | -------------------- |
| optimal gegen basis-getunt | 67 %                 |
| optimal gegen Stark        | 65 %                 |
| Stark gegen Mittel         | 77 %                 |

Selbst perfektes Spiel verliert jede dritte Partie gegen einen ordentlichen Gegner.
