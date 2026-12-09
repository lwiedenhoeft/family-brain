# Proposal

## Why

Der Chat ist die Hauptschnittstelle des Family Brain: Familien sollen in normaler Sprache fragen („Welche Schuhgröße hat Lena?“) und Dinge festhalten („Merk dir: Kinderärztin ist Dr. Yilmaz“). Damit die KI nie unbemerkt etwas Falsches speichert oder nach außen schickt, braucht jeder Schreibvorgang eine klare Freigabe-Regel – und das von Anfang an, bevor Kalender und Aufgaben dazukommen.

Meilenstein: **M1 – Fundament**.

## What Changes

- Bereich „Chat“: Nachrichten schreiben, Antworten lesen, Foto oder PDF anhängen (z. B. Elternbrief).
- Chief-of-Staff-Prompt und Werkzeuge: Wissen durchsuchen und lesen (ohne Rückfrage), Notiz anlegen oder ändern (als Vorschlag).
- Action-Cards: Vorschläge der KI erscheinen mit „Bestätigen“, „Bearbeiten“, „Verwerfen“.
- Freigabe-Regeln: Auto-Approve nur für lokale Schreibvorgänge, die der Nutzer selbst im Chat ausgelöst hat; Aktionen aus angehängten Dateien brauchen immer Bestätigung. Einstellung „Lokale Änderungen ohne Rückfrage übernehmen“ (standardmäßig aus).
- Profil-Auswahl (Elternteil A, Elternteil B, Gemeinsam) mit einstellbaren Namen; die KI weiß, wer schreibt.
- Uploads werden lokal in `uploads/` gespeichert.
- Der Chatverlauf wird nicht gespeichert (Chat ist Schnittstelle, nicht Speicher).

**Nicht im Scope:** Kalender- und Aufgaben-Werkzeuge (eigene Changes), Spracheingabe (`rampup-und-sprache`), Streaming der Antworten.

## Capabilities

### New Capabilities
- `chat`: Unterhaltung mit der KI inklusive Anhängen und Fehlermeldungen.
- `action-approval`: Vorschläge der KI, deren Bestätigung und die Auto-Approve-Regeln.
- `family-profiles`: Profile der Familienmitglieder und das aktive Profil.

### Modified Capabilities

## Impact

- Neue Abhängigkeit `zod` (Werkzeug-Schemas).
- Neue Einstellungen `profiles`, `activeProfile`, `autoApproveLocal`.
- Neue IPC-Kanäle `chat:*`, `actions:*`.
- Neuer Ordner `uploads/` im Datenordner; neuer Prompt `resources/prompts/chief-of-staff.md`.
