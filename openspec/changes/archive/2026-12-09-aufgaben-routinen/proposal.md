# Proposal

## Why

Der häufigste Alltagsfall sind kleine Aufgaben („Turnbeutel waschen“, „Elternbrief unterschreiben“) und wiederkehrende Haushaltsroutinen. Ohne sie bleibt das Dashboard leer und der Chat kann aus einem Elternbrief keine To-dos ableiten.

Meilenstein: **M2 – Kalender, Aufgaben & Ramp-up**.

## What Changes

- Aufgaben lokal in SQLite: Titel, optionales Fälligkeitsdatum, zuständiges Profil, erledigt, optionaler Link zu Notiz oder Upload.
- Routinen mit vier Mustern: täglich, alle N Wochen (beide ab Erledigung), wöchentlich an Wochentag X, monatlich am Tag X (beide ab Plan). Beim Abhaken entsteht die nächste Instanz.
- Neuer Bereich „Aufgaben“: Liste, anlegen, bearbeiten, abhaken, löschen, Filter „Erledigte anzeigen“.
- Dashboard zeigt „Heute fällig“ und „Überfällig“.
- Chat-Werkzeuge: Aufgaben auflisten (sofort) und Aufgabe vorschlagen (Action-Card, Freigabe-Regeln wie beim Wissen).

**Nicht im Scope:** System-Benachrichtigungen, Kinder-Profile, Prioritäten, Tags, Unteraufgaben, Aufgaben im Wochenbriefing (`scheduler-briefing`).

## Capabilities

### New Capabilities
- `tasks`: Aufgaben und Routinen inklusive Wiederholungsberechnung, Anzeige und Erfassung per Chat.

### Modified Capabilities

## Impact

- Neue Tabelle `tasks` (Migration).
- Neue IPC-Kanäle `tasks:*`; neuer Aktionstyp `task.create`.
