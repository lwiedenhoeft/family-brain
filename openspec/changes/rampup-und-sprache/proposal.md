# Proposal

## Why

Ein leeres Family Brain kennt die Familie nicht. Das geführte Kennenlern-Interview füllt den Familienkompass in kurzen Etappen, damit die KI von Anfang an passende Antworten gibt. Spracheingabe senkt die Hürde, besonders unterwegs im Alltag.

Meilenstein: **M2 – Kalender, Aufgaben & Ramp-up**.

## What Changes

- Bereich „Kennenlernen“ mit 5 Modulen (Familie & Profile, Wochenrhythmus & Engpässe, Essen & Haushalt, Werte & Spielregeln, Kalender & Briefing), Fortschrittsanzeige, jederzeit pausier- und wiederholbar.
- Jedes Modul ist ein kurzes KI-Interview; am Ende schlägt die KI eine Ergänzung des Familienkompasses vor (Action-Card, immer mit Bestätigung). Bestätigt = Modul erledigt.
- Nach der Einrichtung führt die App einmal zum Kennenlernen.
- Spracheingabe im Chat und im Kennenlernen: Aufnahme in der App, Transkription über den gewählten Anbieter (Gemini, OpenAI); bei Anthropic ist das Mikrofon ausgegraut. Mikrofon-Berechtigung wird nur dafür freigegeben.

**Nicht im Scope:** Live-Transkription, Sprachausgabe, Briefing-Zeitpunkt als Einstellung (`scheduler-briefing`).

## Capabilities

### New Capabilities
- `rampup`: Geführtes Kennenlern-Interview in Modulen mit Fortschritt.
- `voice-input`: Spracheingabe mit Transkription über den KI-Anbieter.

### Modified Capabilities
- `app-security`: Mikrofon-Berechtigung wird für die eigene Oberfläche freigegeben.

## Impact

- Neuer Prompt `resources/prompts/skills/rampup-interviewer.md`, neue Einstellung `rampupDone`.
- Neue IPC-Kanäle `rampup:*`, `voice:transcribe`.
