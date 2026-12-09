# Tasks

## 1. Anmeldung

- [x] 1.1 Loopback-OAuth-Modul (Server, state, PKCE, Zeitlimit, Abbruch, Code-Austausch über injizierbaren Client); verifiziert durch Unit-Tests (Erfolg, falscher state, Fehler vom Browser, Zeitlimit, Server schließt)
- [x] 1.2 Token-Speicherung, Konto-Status, Trennen mit Widerruf; Build-Variablen in `.env.example`; verifiziert durch Unit-Tests

## 2. Kalender

- [x] 2.1 `CalendarApi` mit Google-Implementierung und In-Memory-Fake; Fehler-Mapping `CalendarAuthError`; Einstellungen `calendars`; verifiziert durch Unit-Tests am Fake und Mapping-Tests
- [x] 2.2 Chat-Werkzeuge `termine_lesen` und `termin_anlegen` (extern ⇒ immer Card), Aktion `calendar.create`; verifiziert durch Unit-Tests (Auto-Approve an ⇒ trotzdem pending; Bestätigen schreibt in den Fake)
- [x] 2.3 IPC `calendar:*`; verifiziert durch Typecheck und Bridge-Shape

## 3. Oberfläche

- [x] 3.1 Einstellungen: Anmelden, Status, Kalenderauswahl, Trennen, „Neu anmelden“ bei Fehler; Einrichtungsschritt „Google-Kalender“ mit „Später“; verifiziert durch E2E mit Fake
- [x] 3.2 Dashboard-Wochenansicht; Card für Termine; verifiziert durch E2E mit Fake

## 4. Abschluss

- [ ] 4.1 Spec-Szenarien abgleichen, `openspec validate google-kalender --strict`, CI grün, Review-Kommentare bearbeitet; echter Google-Login als manueller Schritt für einen Menschen dokumentiert
