# Umzug der alten Apps

Die beiden Patches ergänzen die **alten** Apps um den Hinweis „Umgezogen“ mit Link zum
Spieltisch und dem Knopf „Daten exportieren“. Der Knopf kopiert (oder zeigt zum Kopieren) einen
Code mit allen `blanko.*`- bzw. `kniffel.*`-Einträgen; der Spieltisch nimmt ihn unter
„Daten importieren“ an. Format: `spieltisch1:` und Base64 von `{ "v": 1, "items": { … } }`.

| Patch                     | gegen                          |
| ------------------------- | ------------------------------ |
| `blanko-umgezogen.patch`  | `karlo2026/blanko`, `30189a9`  |
| `kniffel-umgezogen.patch` | `karlo2026/kniffel`, `1737d36` |

**Noch nicht angewendet und nicht veröffentlicht.** Ein Veröffentlichen ändert die alten Apps und
braucht ein Okay. Anwenden im alten Repo:

```bash
git apply /pfad/zu/spieltisch/docs/umzug/blanko-umgezogen.patch
```

Geprüft: `tsc`, ESLint und Prettier sind in beiden alten Repos sauber, beide Apps bauen. Im Browser
wurde in der alten Kniffel-App exportiert und im Spieltisch importiert (3 Einträge, Fremdes bleibt
draußen).
