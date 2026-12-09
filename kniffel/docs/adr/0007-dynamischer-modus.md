# ADR 0007: Dynamischer Modus und Spielerwertung

**Status:** angenommen (Phase 7), Aufbau wie ADR 0007 in Blanko

## Entscheidungen

- **Eine Spielerwertung für alle Modi.** Die App führt eine Elo-Wertung des Menschen auf derselben
  Skala wie die im Labor gemessenen Bot-Wertungen. Sie wird nach jeder Partie fortgeschrieben,
  auch bei fester Stufe, und lokal unter `kniffel.staerke.v1` gespeichert.
- **Paarweise Anpassung:** Jeder Gegner ist ein Zweikampf, gewonnen, wenn der Mensch vor ihm
  landet. Ein geteilter Platz zählt halb (Abweichung von Blanko, dort gibt es keinen). Der Faktor
  (40 je Partie, in den ersten 10 Partien 80) wird auf die Gegner verteilt, damit eine Partie zu
  sechst nicht mehr zählt als zu zweit.
- **Gegnerwahl:** Für jede Sprosse der Leiter werden die erwarteten Platzierungspunkte gegen einen
  Tisch aus lauter Gegnern dieser Wertung berechnet (unabhängige Zweikämpfe, Binomialverteilung
  über die Plätze, Punkte aus `placementPointsByPlace`). Gewählt wird die Sprosse mit dem Wert am
  nächsten an 0. Bei gleichen Gegnern ist das die nächstliegende Wertung; die Rechnung macht die
  Vorgabe aber ausdrücklich und prüfbar.
- **Startwert:** die Wertung der Stufe „Mittel“ (1412).
- **Ein Profil je Partie:** Es steht in der Sitzung (`match.profile`) und wechselt im
  dynamischen Modus beim Start jeder neuen Partie. Der Modus wird als Stufe `dynamisch` mit in
  der Statistik geführt.
- **Anzeige:** Stärke in der Kopfzeile, auf der Startseite mit nächstliegender Stufe („etwa
  Mittel“), am Partieende mit Veränderung und, im dynamischen Modus, der Stärke der nächsten
  Gegner.

## Grenzen

- Die Leiter reicht von rund 1180 bis 1741. Wer darunter oder darüber liegt, bekommt die
  schwächste bzw. stärkste Sprosse; die Erwartung ist dann nicht mehr 0.
- Das Modell nimmt unabhängige Zweikämpfe an. Bei Kniffel stimmt das gut, weil die Spieler sich
  nicht beeinflussen; nur das gemeinsame Ergebnis „wer ist vorn“ hängt am Tisch zusammen.
- Die Wertung ist erst nach etwa zehn Partien belastbar.

## Geprüft

- Tests: Wahrscheinlichkeit, Faktor 80 und 40, Verteilung auf Gegner, geteilte Plätze, Erwartung 0
  bei gleicher Stärke für 2 bis 6 Spieler, die gewählte Sprosse ist für 6 Stärken und 3
  Spielerzahlen die mit der kleinsten Abweichung, Ränder der Leiter.
- Im Browser (375 × 812): „Dynamisch“ gewählt, Partie gespielt und verloren. Stärke 1412 → 1372,
  nächste Partie gegen die schwächere Sprosse (1338).
- **Nicht geprüft:** wie sich die Wertung über viele Partien eines Menschen entwickelt. Dafür
  fehlen echte Spielerdaten.

## Abhängigkeiten

Keine neuen.
