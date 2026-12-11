# Proposal

## Why

Im Familienalltag fehlen vier wiederkehrende Werkzeuge, die Wettbewerber (Bring!, FamilyWall, Skylight, Hearth, Sense, familymind) erfolgreich machen und die perfekt zu Family Brains lokalem Datenschatz passen: wiederverwendbare Einkaufs- und Packlisten, ein ruhiger Vollbild-„Tafel-Modus“ für den Küchen-Laptop/-Bildschirm, ein ehrlicher aber unaufgeregter Überblick über die Aufgabenverteilung („Aufgaben-Spiegel“) auf Basis ohnehin gespeicherter Daten sowie ein druckbares „Betreuungsblatt“ für Babysitter oder Großeltern direkt aus Familienkompass und Kalender.

Meilenstein: **Nach M3 / Pilot-Ausbau (v1.2)** – aufbauend auf `designsystem` (Radix-Tabs, Mitglieder-/Kalenderfarben, Warmes Papier & Tannengrün).

## What Changes

- **Wiederverwendbare Listen (Einkaufsliste & Packlisten):**
  - Neuer Unterbereich **„Listen“** innerhalb von **Aufgaben** (über eine ruhige Radix-Tab-Leiste `Aufgaben` | `Listen` | `Spiegel` – kein zusätzlicher Punkt in der linken Hauptnavigation).
  - Zwei Listentypen: **Einkaufsliste** (Standardliste, „Erledigte leeren“) und **Packlisten** (z. B. *Schwimmbad*, *Wochenende bei Oma*, *Urlaub* – mit einem Klick „Alle Häkchen zurücksetzen“ wiederverwendbar).
  - KI-Werkzeuge im Chat (`listen_auflisten`, `listen_eintrag_vorschlagen`) fügen Einträge nach den üblichen Freigabe-Regeln hinzu. Optional: Ist „Mobiler Zugriff“ aktiv, lässt sich die Einkaufsliste als eigene Notion-Ansicht/Liste mitsynchronisieren.
- **Aufgaben-Spiegel (Care-Work-Transparenz):**
  - Dritter Tab **„Spiegel“** in **Aufgaben** sowie lesendes Chat-Tool `aufgaben_statistik`.
  - Zeigt sachlich und ohne Bewertung (keine Punkte, keine Trophäen) die Verteilung erledigter und offener Aufgaben/Routinen der letzten 30 Tage nach Profil (`Elternteil A`, `Elternteil B`, `Gemeinsam`) mit den vorhandenen Mitgliederfarben (`--member-a`, `--member-b`, `--member-shared`).
- **Ein-Klick-„Betreuungsblatt“ (Babysitter & Großeltern):**
  - Neuer Button **„Betreuungsblatt erstellen“** im Bereich **Wissen** (oberhalb der Notizliste bzw. am Familienkompass).
  - Öffnet einen ruhigen Auswahl- und Vorschau-Dialog: wählbare Abschnitte (Notfallkontakte, Allergien & Essen, Tagesablauf & Regeln, weitere gewählte Notizen sowie Termine der nächsten 1–3 Tage), Ausgabe per Systemdruck oder als lokale 1-Seiten-PDF (ohne Cloud, ohne fremde Konten).
- **„Tafel-Modus“ (Ambient-Küchenansicht):**
  - Dezentes Vollbild-Icon in der Kopfzeile (`Tafel-Modus`, Taste `F11`, Beenden per `Esc` oder Knopf oben rechts).
  - Ruhige, aus Entfernung lesbare 2-Spalten-Ansicht (große Uhr + Datum mit `tabular-nums`, 7-Tage-Kalender, Überfällig & Heute fällig, aktuelles Briefing und – falls vorhanden – heutiges Essen). Navigation, Profil-Wechsler, Chat-Eingabe und Löschknöpfe sind ausgeblendet; Daten aktualisieren sich automatisch jede Minute.

Nicht im Scope:
- Gamification, Punktesysteme, Belohnungen oder Kinder-Profile.
- Online-Freigabelinks über einen Family-Brain-Cloud-Server für Babysitter (Ausgabe bleibt bewusst lokal als PDF/Ausdruck).
- Direkte Anbindung an Bring! oder Supermarkt-Lieferdienste.
- Eigene mobile App (mobiler Zugriff bleibt beim optionalen Notion-Brücken-Konzept).

## Capabilities

### New Capabilities
- `checklists`: Lokale Einkaufs- und wiederverwendbare Packlisten mit Rücksetz-Funktion, Chat-Integration nach Freigabe-Regeln und optionaler Notion-Synchronisation der Einkaufsliste.
- `caregiver-handout`: Lokales Zusammenstellen, Vorschau und Druck-/PDF-Export eines kompakten Betreuungsblatts für Babysitter oder Großeltern aus Familienkompass, Wissen und Kalender.
- `ambient-board`: Ruhiger Vollbild-Tafel-Modus für geteilte Küchen-/Flur-Bildschirme mit großer Lesetypografie, automatischer Aktualisierung und ausgeblendeten Bearbeitungs- und Navigationskontrollen.

### Modified Capabilities
- `tasks`: Gliederung des Bereichs „Aufgaben“ in die Ansichten „Aufgaben“, „Listen“ und „Spiegel“ sowie eine neutrale 30-Tage-Verteilungsübersicht (inkl. lesendem Chat-Tool).
- `app-shell`: Umschalter für den Tafel-Modus in der Kopfzeile (`F11` / `Esc`) unter Beibehaltung der kompakten Hauptnavigation.

## Impact

- **Datenbank:** Neue Drizzle-Migration für `checklists` (`id`, `title`, `kind`: `'shopping' | 'packing'`, `createdAt`) und `checklist_items` (`id`, `checklistId`, `text`, `checked`, `position`, `external`). Keine Migration für den Aufgaben-Spiegel (nutzt bestehende `tasks.doneAt` + `tasks.assignee`) oder das Betreuungsblatt.
- **Main-Prozess:** Neues Modul `src/main/checklists/index.ts`, `src/main/handout/index.ts` (PDF-Erzeugung über isoliertes, verstecktes Electron-`BrowserWindow` mit `printToPDF` und strikter CSP/HTML-Escaping), Erweiterung von `src/main/tasks/index.ts` (30-Tage-Statistik), Chat-Tools in `src/main/chat/index.ts` und `src/main/chat/actions.ts`.
- **Shared / IPC:** Kanäle `checklists:*` (`list`, `create`, `delete`, `addItem`, `toggleItem`, `removeItem`, `reset`, `clearChecked`), `tasks:stats`, `handout:exportPdf`, `handout:print`.
- **Renderer (Designsystem-konform):**
  - Radix-`Tabs` in `tasks-page.tsx` (`Aufgaben` | `Listen` | `Spiegel`).
  - `ChecklistPanel`, `TaskBalanceView`, `HandoutDialog` (in `knowledge.tsx`), `AmbientBoard` (in `App.tsx`).
  - Keine Verbreiterung der linken Hauptnavigation.
- **Datenschutz (`site/datenschutz.html`):** Nur falls der optionale Einkaufslisten-Sync über Notion gewählt wird, ergänzt Abschnitt 5 („Notion“), dass neben Aufgaben auf Wunsch auch die Einkaufsliste im eigenen Notion-Konto liegt. Alle übrigen Funktionen sind 100 % lokal.
