# Alpha-Test

Erster Test mit einer echten Nutzerin am Entwicklungsrechner. Ziel: herausfinden, wo Family Brain im Alltag hakt, bevor fremde Familien es bekommen.

## Vorbereitung (Entwickler)

1. Aktuellen Stand holen und Abhängigkeiten installieren: `git pull && npm ci`.
2. Starten mit `npm run dev:alpha`. Das nutzt ein eigenes Profil unter `~/.local/share/family-brain-alpha/` (Datenbank, Notizen, Backups, Autostart-Eintrag). Entwicklerdaten in `~/.config/family-brain` bleiben unberührt.
3. Das Terminal offen lassen: Wird es geschlossen, endet die App. Fehlermeldungen erscheinen dort und in `~/.local/share/family-brain-alpha/family-brain/logs/main.log`.
4. Einen Gemini-Key bereithalten (oder die Testerin legt bei Schritt 2 der Einrichtung selbst einen an).

Bekannte Grenzen dieser Version:
- **Google-Kalender geht noch nicht**: Der OAuth-Client fehlt. In der Einrichtung „Später“ wählen.
- Mobiler Zugriff über Notion ist ein Pilot und für diesen Test optional.
- Fehlerberichte werden im Entwicklungsmodus nicht gesendet.
- Autostart verweist im Entwicklungsmodus auf kein startbares Programm; der Eintrag liegt im Alpha-Profil und stört nicht.

Neu anfangen: App beenden, `~/.local/share/family-brain-alpha/` löschen, neu starten.

## Für die Testerin

Bitte laut denken: Was erwarten Sie, was passiert stattdessen? Alles, was verwirrt, ist ein Fund, kein Fehler von Ihnen.

| # | Aufgabe | Notizen |
|---|---|---|
| 1 | Einrichtung durchlaufen. Den Kalender-Schritt mit „Später“ überspringen. | |
| 2 | „Kennenlernen“: mindestens ein Modul durchsprechen (z. B. Familie, Wochenablauf). | |
| 3 | In Einstellungen die Namen der beiden Elternteile eintragen. | |
| 4 | Drei echte Aufgaben für diese Woche anlegen, verschiedenen Personen zuordnen, eine davon wöchentlich wiederholen. | |
| 5 | Im Chat eine Aufgabe in eigenen Worten anlegen lassen („Erinner mich, Freitag Turnbeutel zu waschen“). | |
| 6 | Im Chat etwas merken lassen („Merk dir: …“) und später danach fragen. | |
| 7 | Ein Foto oder PDF (z. B. Elternbrief) im Chat hochladen und fragen, was zu tun ist. | |
| 8 | Unter „Wissen“ die gemerkte Notiz finden und ändern. | |
| 9 | Auf dem Dashboard eine Aufgabe abhaken. Erscheint die wiederkehrende Aufgabe wieder? | |
| 10 | „Wochenbriefing jetzt erstellen“ und lesen. Hilfreich? | |
| 11 | Spracheingabe (Mikrofon im Chat) ausprobieren. | |
| 12 | Ein Backup erstellen (Einstellungen). | |

## Abschlussfragen

1. Was war am nützlichsten?
2. Wo sind Sie hängen geblieben?
3. Was haben Sie gesucht und nicht gefunden?
4. Wie wirkt das Aussehen: freundlich, übersichtlich, zu voll?
5. Würden Sie es nächste Woche wieder öffnen? Wofür?
6. Auf einer Skala 1–10: Wie wahrscheinlich empfehlen Sie es einer befreundeten Familie?

## Nachbereitung (Entwickler)

Funde als GitHub-Issues anlegen, ohne persönliche Daten aus dem Test (Namen, Termine, Notizinhalte). Bei Abstürzen `main.log` prüfen und nur die nötigen Zeilen übernehmen.
