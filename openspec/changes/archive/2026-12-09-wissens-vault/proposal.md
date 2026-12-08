# Proposal

## Why

Das Familienwissen (Familienkompass, Notizen wie „Schuhgrößen“, „Notfallkontakte“) ist das Gedächtnis des Family Brain. Chat, Ramp-up und Briefing schreiben später dorthin; deshalb braucht es zuerst einen sicheren, durchsuchbaren Speicher mit Versionshistorie, damit eine fehlerhafte KI-Änderung nie Wissen zerstört.

Meilenstein: **M1 – Fundament**.

## What Changes

- Markdown-Vault im App-Datenordner (`memory/`): `familienkompass.md` und Notizen unter `memory/wissen/`.
- Bereich „Wissen“: Notizen auflisten, durchsuchen, lesen (formatiert), anlegen, bearbeiten, löschen.
- Volltextsuche über alle Notizen.
- Versionshistorie: Vor jeder Änderung und jedem Löschen wird die bisherige Fassung gesichert (letzte 20 je Notiz); „Vorherige Version wiederherstellen“ je Notiz.
- Main-seitige Vault-Schnittstelle, die spätere KI-Funktionen nutzen; Schreibvorgänge tragen ihre Quelle (Nutzer oder KI).

**Nicht im Scope:** KI-Schreibvorgänge und deren Freigabe (`chat-und-freigaben`), Uploads und Links darauf (`chat-und-freigaben`), Inhalte des Familienkompasses (`rampup-und-sprache`).

## Capabilities

### New Capabilities
- `knowledge-vault`: Speichern, Durchsuchen, Versionieren und Wiederherstellen von Familienwissen als Markdown-Notizen.

### Modified Capabilities

## Impact

- Neue Abhängigkeit `react-markdown`.
- Neue Migration: FTS5-Suchindex.
- Neue IPC-Kanäle `vault:*`.
