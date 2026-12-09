# Proposal

## Why

Termine sind der Kern des Familienalltags und liegen bei den meisten Familien bereits im Google Kalender. Das Family Brain soll sie zeigen, bei Fragen berücksichtigen und neue Termine eintragen – ohne dass Familien eine Google-Cloud-Konsole sehen.

Meilenstein: **M2 – Kalender, Aufgaben & Ramp-up**.

## What Changes

- „Mit Google anmelden“ über einen eingebauten Desktop-OAuth-Client (PKCE, Loopback-Redirect, Anmeldung im Standard-Browser). Ein Google-Konto.
- Auswahl, welche Kalender angezeigt werden, und in welchen neue Termine geschrieben werden.
- Dashboard: Termine der nächsten 7 Tage.
- Chat-Werkzeuge: Termine lesen (sofort) und Termin vorschlagen – Kalendereinträge wirken nach außen und brauchen daher **immer** eine Bestätigung.
- Einrichtungs-Assistent: optionaler Schritt „Google-Kalender“.
- Einstellungen: verbundenes Konto, Kalenderauswahl, Verbindung trennen.

**Nicht im Scope:** Gmail, mehrere Konten, Termine ändern oder löschen, wiederkehrende Termine anlegen, Google-Verifizierung (organisatorisch, mit Pilotstart).

## Capabilities

### New Capabilities
- `google-calendar`: Anmeldung bei Google, Kalenderauswahl, Termine lesen und nach Bestätigung anlegen.

### Modified Capabilities
- `onboarding`: zusätzlicher optionaler Schritt „Google-Kalender“.

## Impact

- Neue Abhängigkeiten `@googleapis/calendar`, `google-auth-library` (statt des 246 MB großen `googleapis`).
- Build-Variablen `MAIN_VITE_GOOGLE_CLIENT_ID`, `MAIN_VITE_GOOGLE_CLIENT_SECRET` (Desktop-Client; laut Google nicht geheim, trotzdem nicht im Repo).
- Refresh-Token im Geheimnis-Speicher; neue Einstellungen für Kalenderauswahl.
- Neuer Aktionstyp `calendar.create` (extern).
