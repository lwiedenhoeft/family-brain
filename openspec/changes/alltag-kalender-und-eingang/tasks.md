# Tasks

## 1. Nur-Lese-`.ics`-Kalender-Abos (Main & DB)

- [x] 1.1 Drizzle-Schema (`calendar_feeds`, `calendar_feed_events`) und Migration erstellen; `openDatabase`-Migrationstest ergänzen.
- [x] 1.2 `src/main/calendars/ics.ts`: URL- und SSRF-Prüfung (`https://`, DNS-Check gegen private/Loopback-Netze, manuelle Redirect-Prüfung, 5-MB-/Timeout-Limit), optionaler Basic-Auth-Abruf aus `safeStorage`, RFC-5545-Parsing inkl. `RRULE`/DST-Expansion. Unit-Tests für SSRF, Redirects, `RRULE`, DST und Fehler-Fallback.
- [x] 1.3 Kalender-Aggregator `src/main/calendars/index.ts`: führt Google-Kalender und aktive `.ics`-Feeds zu einheitlichen `EventView[]` zusammen; Scheduler-Tick in `src/main/index.ts` aktualisiert fällige Feeds (max. 1×/Stunde mit `ETag`/`If-Modified-Since`).
- [x] 1.4 IPC-Kanäle `feeds:list`, `feeds:add`, `feeds:update`, `feeds:remove`, `feeds:refresh` in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` und E2E-Bridge-Test ergänzen.
- [x] 1.5 Chat-Tool `termine_lesen` auf den Aggregator umstellen; Unit-Test beweist, dass `.ics`-Feed-Termine `externalRead = true` setzen und Auto-Approve im Chat-Zug sperren.

## 2. `.eml`-Uploads, Globales Drag-and-Drop & Elternbrief-Skill

- [x] 2.1 `src/main/chat/uploads.ts`: `.eml`-Erkennung, lokale Speicherung in `uploads/` (max. 10 MB) und sichere Text-Extraktion (`From`, `Subject`, `Date`, `text/plain` bzw. bereinigtes HTML ohne Skripte, Längenbegrenzung). Unit-Tests für gültige `.eml`, HTML-Mail, manipulierte Dateien und Größenlimit.
- [x] 2.2 Skill `resources/prompts/skills/elternbrief-parser.md` erstellen und in `src/main/chat/index.ts` einbinden, sobald Anhänge im Verlauf liegen; Unit-Tests für Systemprompt-Einbindung und Prompt-Injection-Schutz.
- [x] 2.3 Globale Drag-and-Drop-Zone in `src/renderer/src/App.tsx` (mit ruhigem Tannengrün-Overlay) und `onPaste`-Bildübernahme auf Dashboard- und Chat-Eingabe; Drop vom Dashboard wechselt in den Chat mit angehängter Datei und vorausgefülltem Vorschlagstext (kein Auto-Senden).

## 3. Bündel-Freigabe („Alle N bestätigen“)

- [x] 3.1 `confirmAll` in `src/main/chat/actions.ts` und IPC-Kanal `actions:confirmAll` implementieren (sequenzielle Ausführung, Teilfehler isoliert je Karte); Unit-Tests für Komplett-Erfolg, vorher verworfene Karte und Teilfehler.
- [x] 3.2 Sammel-Leiste oberhalb mehrerer offener Action-Cards in `src/renderer/src/features/chat.tsx` umsetzen (Typ-Zusammenfassung, `warning`-Badge bei externen/Kalender-Aktionen, „Alle N bestätigen“ und „Alle verwerfen“).

## 4. Langzeit-Radar im Wochenbriefing (8–45 Tage)

- [ ] 4.1 `src/main/briefing/index.ts` erweitern: sammelt zusätzlich Termine (Google + `.ics`) und Aufgaben im Fenster `+8..+45` Tage sowie den gekappten Familienkompass als getrennte Datenfelder; `resources/prompts/skills/wochenbriefing.md` um optionalen Abschnitt `## Bald im Blick` (max. 3 Hinweise) ergänzen.
- [ ] 4.2 Unit-Tests in `src/main/briefing/index.test.ts` für 45-Tage-Vorlauf, Betrieb nur mit `.ics`-Feed ohne Google-Konto und Weglassen von `## Bald im Blick` ohne Vorlauf-Daten.

## 5. Einstellungs-UI, Datenschutz & Abschlussprüfung

- [ ] 5.1 Unterabschnitt „Weitere Kalender (.ics-Abos)“ in der Einstellungskarte „Kalender & Mobil“ (`src/renderer/src/features/settings-page.tsx`) sowie `WeekView`-Anpassung (Anzeige auch ohne Google-Konto bei aktiven Feeds).
- [ ] 5.2 `site/datenschutz.html` um den optionalen Datenfluss „Kalender-Abos (.ics)“ erweitern.
- [ ] 5.3 E2E-Tests (`e2e/`) für `.ics`-Feed-Anzeige in `WeekView`, Drag-and-Drop/`.eml`-Upload und Sammel-Bestätigung; `npm run typecheck`, `npm test`, `npm run test:e2e`.
