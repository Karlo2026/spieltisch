# Labor: analyze (basis-getunt)

300 Runden, gleichmäßig 2 bis 6 Spieler, Seed 1. Alle Plätze spielen basis-getunt;
an zufällig gewählten Entscheidungspunkten werden zwei Alternativen mit denselben Zufallszahlen
zu Ende gespielt. „·“: weniger als 30 Fälle.

## Ab welcher geschätzten Punktzahl lohnt sich das Klopfen?

Platzierungspunkte „jetzt klopfen“ minus „ziehen und normal weiterspielen“. Positiv: Klopfen lohnt sich.
Schätzung wie der Bot sie sieht (unbekannte Karten mit Erwartungswert).

### Grenze: bis zu welcher Schätzung Klopfen gewinnt

| Spieler | 1. Tischrunde | 2.–3. | 4.–6. | 7.+ |
| --- | --- | --- | --- | --- |
| 2 | – | – | – | – |
| 3 | – | – | – | – |
| 4 | – | – | – | – |
| 5 | – | – | – | – |
| 6 | – | – | – | – |

### 2 Spieler

| Schätzung | 1. Tischrunde | 2.–3. | 4.–6. | 7.+ |
| --- | --- | --- | --- | --- |
| 0–1 | · | · | · | · |
| 2–3 | · | · | · | · |
| 4–5 | · | · | · | · |
| 6–7 | · | · | · | · |
| 8–9 | · | · | · | · |
| 10–11 | · | · | · | · |
| 12–13 | · | · | · | · |
| 14–15 | · | · | · | · |
| 16–17 | · | · | · | · |
| 18–19 | · | · | · | · |
| 20+ | · | · | · | · |

### 3 Spieler

| Schätzung | 1. Tischrunde | 2.–3. | 4.–6. | 7.+ |
| --- | --- | --- | --- | --- |
| 0–1 | · | · | · | · |
| 2–3 | · | · | · | · |
| 4–5 | · | · | · | · |
| 6–7 | · | · | · | -1.09 |
| 8–9 | · | · | · | -1.43 |
| 10–11 | · | · | · | · |
| 12–13 | · | · | · | · |
| 14–15 | · | · | · | · |
| 16–17 | · | · | · | · |
| 18–19 | · | · | · | · |
| 20+ | -1.89 | -1.84 | · | · |

### 4 Spieler

| Schätzung | 1. Tischrunde | 2.–3. | 4.–6. | 7.+ |
| --- | --- | --- | --- | --- |
| 0–1 | · | · | · | · |
| 2–3 | · | · | · | · |
| 4–5 | · | · | · | -0.37 |
| 6–7 | · | · | · | -1.53 |
| 8–9 | · | · | · | -1.36 |
| 10–11 | · | · | · | -1.82 |
| 12–13 | · | · | · | -1.35 |
| 14–15 | · | · | -1.45 | · |
| 16–17 | · | · | · | · |
| 18–19 | · | · | · | · |
| 20+ | -1.75 | -1.49 | · | · |

### 5 Spieler

| Schätzung | 1. Tischrunde | 2.–3. | 4.–6. | 7.+ |
| --- | --- | --- | --- | --- |
| 0–1 | · | · | · | · |
| 2–3 | · | · | · | · |
| 4–5 | · | · | · | -0.67 |
| 6–7 | · | · | · | -1.74 |
| 8–9 | · | · | · | -1.76 |
| 10–11 | · | · | · | -1.44 |
| 12–13 | · | · | -1.95 | -1.93 |
| 14–15 | · | · | · | -1.53 |
| 16–17 | · | · | -1.85 | · |
| 18–19 | · | -1.13 | · | · |
| 20+ | -1.37 | -1.58 | · | · |

### 6 Spieler

| Schätzung | 1. Tischrunde | 2.–3. | 4.–6. | 7.+ |
| --- | --- | --- | --- | --- |
| 0–1 | · | · | · | · |
| 2–3 | · | · | · | · |
| 4–5 | · | · | · | · |
| 6–7 | · | · | · | -1.88 |
| 8–9 | · | · | · | -1.69 |
| 10–11 | · | · | · | -1.88 |
| 12–13 | · | · | -1.62 | -1.49 |
| 14–15 | · | · | -1.91 | -1.50 |
| 16–17 | · | -2.00 | -1.75 | · |
| 18–19 | · | -2.09 | -1.59 | · |
| 20+ | -1.69 | -1.56 | · | · |

## Welcher 10-Tausch ist der beste?

Platzierungspunkte „dieser Tausch“ minus „Tausch nach Faustregeln“ nach einer abgelegten 10
(die Wirkung ist Pflicht), nach Punktwert der eigenen und der Zielkarte
(soweit bekannt) und danach, ob der Gegner geschätzt führt.

| eigene Karte | Zielkarte | Ziel führt | Ziel führt nicht |
| --- | --- | --- | --- |
| 1–3 | 1–3 | · | · |
| 1–3 | 4–6 | · | · |
| 1–3 | 7–9 | · | · |
| 1–3 | 10 | · | · |
| 1–3 | verdeckt | · | -0.26 |
| 4–6 | 1–3 | · | · |
| 4–6 | 4–6 | · | · |
| 4–6 | 7–9 | · | · |
| 4–6 | 10 | · | · |
| 4–6 | verdeckt | · | +0.05 |
| 7–9 | 1–3 | · | · |
| 7–9 | 4–6 | · | · |
| 7–9 | 7–9 | · | · |
| 7–9 | 10 | · | · |
| 7–9 | verdeckt | · | · |
| 10 | 1–3 | · | · |
| 10 | 4–6 | · | · |
| 10 | 7–9 | · | · |
| 10 | 10 | · | · |
| 10 | verdeckt | · | · |
| verdeckt | 1–3 | · | · |
| verdeckt | 4–6 | · | · |
| verdeckt | 7–9 | · | · |
| verdeckt | 10 | · | · |
| verdeckt | verdeckt | +0.76 | +0.02 |

## Wann lohnt sich das Ablegen auf Verdacht?

Platzierungspunkte „unbekannte Karte auf Verdacht ablegen“ minus „normale Wahl“,
nach Wahrscheinlichkeit, dass die Karte passt.

| Trefferchance | Differenz | Std.-Fehler | Fälle |
| --- | --- | --- | --- |
| unter 5 % | -0.60 | 0.065 | 745 |
| 5–10 % | -0.52 | 0.057 | 1084 |
| 10–20 % | -1.16 | 0.185 | 88 |
| 20 % und mehr | -2.33 | 0.667 | 3 |

## Wie viel bringen Paare gleichen Rangs?

- Gesparte Punkte je Endhand im Schnitt: 3.21 (1200 Hände)
- Ø Platzierungspunkte mit Paar: 0.24 (758 Hände)
- Ø Platzierungspunkte ohne Paar: -0.41 (442 Hände)
