# Manuelle Prüfungen

Diese Punkte decken die automatischen Tests nicht ab, weil sie echte Konten, echte Hardware oder einen echten Desktop brauchen. Vor dem ersten Release und vor dem Pilot einmal durchgehen.

## Einmalige Einrichtung (Maintainer)

1. **Google-OAuth-Client:** In der Google Cloud Console ein Projekt anlegen, die Calendar API aktivieren und einen OAuth-Client vom Typ *Desktop-App* erstellen. Den Zustimmungsbildschirm auf *In Produktion* stellen (sonst laufen Tokens nach 7 Tagen ab). Bereiche: `openid`, `email`, `calendar.calendarlist.readonly`, `calendar.events`.
2. **Repo-Secrets:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` und optional `SENTRY_DSN` unter *Settings → Secrets and variables → Actions* anlegen. Lokal stehen dieselben Werte als `MAIN_VITE_*` in `.env` (siehe `.env.example`).
3. **Release:** Version in `package.json` setzen, Tag `v<version>` pushen. Der Workflow baut Windows- und Linux-Installer und legt einen **Entwurf** an; nach dem Prüfen auf GitHub veröffentlichen.

## Prüfliste

| Bereich | Schritt | Erwartung |
|---|---|---|
| KI-Anbieter | Gültigen Gemini-Key in der Einrichtung eingeben, „Key testen“ | „Key funktioniert und wurde sicher gespeichert.“; Chat antwortet |
| KI-Anbieter | Chat: „Merk dir: …“, „Aufgabe: …“ mit echtem Modell | Action-Cards erscheinen, Bestätigen schreibt |
| Spracheingabe | Mikrofon im Chat mit Gemini und mit OpenAI | Gesprochener Text landet im Eingabefeld |
| Google-Kalender | „Mit Google anmelden“, Hinweis „App nicht überprüft“ bestätigen | „Verbunden mit <E-Mail>“, Kalenderliste erscheint |
| Google-Kalender | Termin im Chat vorschlagen lassen und bestätigen | Termin steht im gewählten Google-Kalender |
| Google-Kalender | Zugriff unter myaccount.google.com widerrufen, App neu laden | „Die Verbindung zu Google muss erneuert werden“ mit „Neu anmelden“ |
| Hintergrund | Fenster schließen | Hinweis beim ersten Mal; Tray-Symbol bleibt; Klick öffnet wieder |
| Hintergrund | Autostart einschalten, neu anmelden (Windows und Linux) | App startet versteckt im Tray |
| Hintergrund | App ein zweites Mal starten, während sie im Tray läuft | Vorhandenes Fenster erscheint |
| Briefing | Briefing-Zeit auf in 2 Minuten stellen, warten | Briefing-Karte erscheint auf dem Dashboard |
| Backup | „Backup erstellen“, Daten ändern, „Backup laden“ | App startet neu mit dem alten Stand; vorheriger Stand liegt in `backups/pre-restore-…` |
| Backup | Backup-Ordner auf USB-Stick wählen, Stick abziehen | Einstellungen zeigen „Backup-Ordner nicht erreichbar“ |
| Updates | Zweites Release veröffentlichen, App mit erstem laufen lassen | „Update auf … wird beim Beenden installiert“; nach Neustart neue Version |
| Installer | Windows-Setup und AppImage/.deb auf frischem System | Start ohne Fehlermeldung, Einrichtung erscheint |
| Mobiler Zugriff | „Mobilen Zugriff einrichten“ mit echtem Notion-Konto | Datenbank „Family Brain – Aufgaben“ entsteht mit allen offenen Aufgaben |
| Mobiler Zugriff | Am Handy (Claude, dann ChatGPT) Aufgabe anlegen, ändern, abhaken; Termine fragen (Anleitung: `docs/mobiler-zugriff.md`) | Nach dem nächsten Abgleich genau einmal am Rechner; Folgeaufgabe bei Routinen |
| Mobiler Zugriff | Spalte „Fällig“ in Notion umbenennen, abgleichen, „Spalten wiederherstellen“ | Meldung erscheint; danach läuft der Abgleich wieder |
| Mobiler Zugriff | „Mobilen Zugriff beenden“ mit „Kopie in Notion entfernen“ | Datenbank liegt im Notion-Papierkorb; Aufgaben bleiben am Rechner |
