# Proposal

## Why

Ohne LLM-Zugang kann das Family Brain nichts tun, und nicht-technische Familien scheitern am rohen „API-Key eintragen“. Eine geführte Einrichtung mit Schritt-für-Schritt-Links und „Key testen“ macht den ersten Start schaffbar. Gleichzeitig braucht jeder spätere KI-Change (Chat, Briefing, Ramp-up) eine einheitliche Modellschicht mit verständlichen Fehlermeldungen.

Meilenstein: **M1 – Fundament**.

## What Changes

- Einrichtungs-Assistent beim ersten Start: Willkommen → LLM-Anbieter und Key → Fehlerberichte (Opt-in) → Fertig. Er erscheint, bis er einmal abgeschlossen wurde.
- Anbieterwahl Gemini (Standard, empfohlen), OpenAI, Anthropic; Key wird verschlüsselt gespeichert und vor dem Speichern mit einem minimalen Aufruf geprüft.
- Modellschicht mit zwei Stufen (schnell / gründlich) und Standardmodellen je Anbieter; in den Einstellungen änderbar.
- Einheitliche deutsche Fehlermeldungen für ungültigen Key, Kontingent erschöpft und Anbieter nicht erreichbar, mit Button „Zu den Einstellungen“. Kein automatischer Anbieterwechsel, keine Wiederholungsschleifen.
- Einstellungsseite: Anbieter/Key ändern, Modelle, Fehlerberichte an/aus.
- Optionale Fehlerberichte (Sentry EU), standardmäßig aus, nur Absturzberichte, Pfade und Inhalte werden entfernt.
- Warnung, wenn der App-Datenordner in einem Sync-Ordner liegt.
- Deutsche Meldung mit Lösungshinweis, wenn Linux keinen Schlüsselbund bietet (aus `app-geruest` übernommen).

**Nicht im Scope:** Chat und Tool-Calling (`chat-und-freigaben`), Google-Login (`google-kalender`, ergänzt den Assistenten um einen Schritt), Sprach-Transkription (`rampup-und-sprache`), Log-Export (M3).

## Capabilities

### New Capabilities
- `onboarding`: Geführte Ersteinrichtung und deren Abschlusszustand.
- `llm-provider`: Anbieterwahl, Key-Prüfung, Modellstufen und Fehlerbehandlung von LLM-Aufrufen.
- `app-settings`: Einstellungsseite und dauerhaft gespeicherte, nicht geheime Einstellungen.
- `crash-reporting`: Opt-in-Absturzberichte und deren Datenschutzgrenzen.
- `data-folder-check`: Warnung bei Datenordner im Sync-Ordner.

### Modified Capabilities
- `app-security`: Externe https-Links öffnen erst nach Bestätigung (Review-Fund: programmatische Navigation konnte Daten an den Browser übergeben).

## Impact

- Neue Abhängigkeiten: `ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@sentry/electron`.
- Neue DB-Tabelle `settings` (Migration).
- Neue IPC-Kanäle für Einstellungen, Key-Test und Einrichtung.
- Build-Variable `SENTRY_DSN` (in `.env.example` dokumentiert); ohne sie sind Fehlerberichte technisch aus.
