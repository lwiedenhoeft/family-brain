# Tasks

## 1. Scheduler und Briefing

- [x] 1.1 `lastScheduledBefore` und `isDue` als reine Funktionen; verifiziert durch Unit-Tests (pünktlich, Rechner aus über mehrere Wochen → einmal, schon erledigt, Uhrzeit-Grenze, Sommerzeit)
- [x] 1.2 Tabellen `jobs`, `briefings`; Briefing-Erzeugung mit Aufgaben + Kalender; Fehler gespeichert; Scheduler-Tick; verifiziert durch Unit-Tests (Inhalt geht an das Modell, ohne Kalender, Fehler gespeichert und `last_run` gesetzt)
- [x] 1.3 IPC `briefing:latest|dismiss|runNow`; Einstellungen `briefing`, `autostart`; verifiziert durch Typecheck und Bridge-Shape

## 2. Hintergrund

- [x] 2.1 Tray, Schließen ins Tray, Hinweis beim ersten Schließen, `--hidden`; verifiziert manuell und per E2E (Fenster schließen → Prozess läuft, `app.quit` beendet)
- [x] 2.2 Autostart Windows (Login-Item) und Linux (.desktop), nicht in Dev/E2E; verifiziert durch Unit-Test des .desktop-Inhalts

## 3. Oberfläche

- [x] 3.1 Briefing-Karte auf dem Dashboard (Text, Gelesen, Fehler + Jetzt erstellen); Einstellungen Wochentag/Uhrzeit/Autostart; verifiziert durch E2E mit Test-Modell

## 4. Abschluss

- [x] 4.1 Spec-Szenarien abgleichen, `openspec validate scheduler-briefing --strict`, CI grün, Reviews bearbeitet
