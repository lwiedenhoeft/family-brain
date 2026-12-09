# Design

## Context

Nutzt Chat-Service, Aktions-Register und Modellschicht. Motivation: siehe `proposal.md`.

## Decisions

### Kennenlernen = Chat mit Modul-Prompt
`createChat` bekommt einen optionalen Modus `{ rampupModule: 1..5 }`: anderer System-Prompt (`rampup-interviewer.md` mit Modulthema) und ein zusätzliches Werkzeug `modul_abschliessen(abschnitt_markdown, zusammenfassung)`. Das Werkzeug liest den aktuellen Kompass und schlägt `vault.write` mit angehängtem Abschnitt vor – mit `external: true`-artiger Pflicht zur Bestätigung (`forceAsk`). Die Bestätigung markiert das Modul erledigt: Das Register meldet angewandte Aktionen mit einem optionalen `onApplied`-Tag (`rampup:<n>`), Main schreibt dann `rampupDone`.

### Transkription
`transcribe(bytes, mediaType)` in der Modellschicht:
- Gemini: `generateText` mit Audio-`file`-Part und der Anweisung „Gib nur den gesprochenen Text wieder“ (Stufe schnell).
- OpenAI: `transcribe` mit `gpt-4o-mini-transcribe`.
- Anthropic: Fehler `unsupported` (UI verhindert den Aufruf).
Renderer nimmt mit `MediaRecorder` (`audio/webm`) auf, max. 2 Minuten. Fehler → gemeinsame Fehlerkategorien.

### Mikrofon-Berechtigung
Permission-Handler erlaubt `media` nur, wenn `mediaTypes` ausschließlich `audio` enthält und die Anfrage aus der App-Herkunft kommt; Check-Handler entsprechend.
