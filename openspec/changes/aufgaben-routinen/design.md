# Design

## Context

Baut auf `chat-und-freigaben` (Aktions-Register, Freigabe-Regel) auf. Motivation: siehe `proposal.md`.

## Goals / Non-Goals

**Goals:** Wiederholungsberechnung als reine Funktion auf Kalendertagen (keine Uhrzeiten, keine Zeitzonenfehler).

**Non-Goals:** Uhrzeiten, Erinnerungen, Sortierung per Drag & Drop.

## Decisions

### Datum als `YYYY-MM-DD`-String
Fälligkeit ist ein Kalendertag in lokaler Zeit. Gespeichert als Text, gerechnet über UTC-Mittag-`Date`s, damit Sommerzeit-Wechsel keine Tage verschieben. „Heute“ kommt aus der lokalen Zeit des Rechners.

### Tabelle `tasks`
`id INTEGER PK, title TEXT, due TEXT NULL, assignee TEXT ('a'|'b'|'shared'), recurrence TEXT NULL (JSON), link TEXT NULL, done_at TEXT NULL, created_at TEXT`. Erledigt = `done_at IS NOT NULL`.

### Wiederholung
`Recurrence = { kind: 'daily' } | { kind: 'weeks'; n: 1..52 } | { kind: 'weekday'; day: 0..6 } | { kind: 'monthday'; day: 1..31 }`.
`nextDue(rule, plannedDue, completedOn)`:
- `daily`: completed + 1; `weeks`: completed + 7n.
- `weekday`: nächster Tag mit `day` strikt nach `plannedDue` (ohne Fälligkeit: nach `completedOn`).
- `monthday`: Folgemonat von `plannedDue`, Tag = min(day, Monatslänge).
Abhaken + Folgeinstanz in einer Transaktion.

### Aktionen verallgemeinern
`ActionView` wird eine diskriminierte Union über `kind`; `task.create` trägt einen `TaskDraft` (Titel, Fälligkeit, Zuständigkeit, Routine). Beim Bearbeiten in der Card sind Titel und Fälligkeit änderbar. Eingaben aus der KI werden mit zod validiert (ungültiges Datum → Tool-Fehler an die KI).

### UI
Bereich „Aufgaben“ zwischen „Chat“ und „Wissen“. Formular: Titel, Datum (`<input type="date">`), Zuständigkeit, Wiederholung. Dashboard bekommt zwei Listen mit Checkbox.

## Risks / Trade-offs

- [Routine mit Fälligkeit weit in der Vergangenheit erzeugt bei „ab Plan“ wieder eine überfällige Instanz] → Gewollt laut Projektbeschreibung (feste Termine); sichtbar unter „Überfällig“.
