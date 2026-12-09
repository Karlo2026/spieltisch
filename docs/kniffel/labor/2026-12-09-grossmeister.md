# Großmeister gegen OptimalBot (Phase 9)

Die Zahlen und die Entscheidung stehen in [ADR 0009](../adr/0009-grossmeister.md). Kurz:

- Rollouts mit Platzierungspunkten waren zu langsam (zwei Läufe mit je 1000 Partien: nach zehn Minuten war erst einer fertig).
- Mit Mittel und Streuung aus Tabellen gerechnet kommt der beste Großmeister auf **50,3 %
  Siegquote** gegen den OptimalBot (300.000 Partien, Seed 77), bei im Mittel 2,4 Punkten weniger.
  Das sind etwa 2 Elo-Punkte.
- Er bleibt deshalb weg; die Stufen sind Anfänger, Mittel, Stark und Meister.

Nachmessen (nur auf dem Zweig `grossmeister-versuch`):

```bash
npm run lab -- solve
npm run lab -- simulate --seats gm-d,optimal --games 300000 --seed 77
```
