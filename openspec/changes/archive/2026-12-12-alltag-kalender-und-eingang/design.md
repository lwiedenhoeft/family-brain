# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Zielumfang. Aktuell kommen Termine ausschließlich aus einem verbundenen Google-Konto (`src/main/google/calendar.ts`, `calendar:week`), Uploads funktionieren nur über den Büroklammer-Button im Chat (`src/renderer/src/features/chat.tsx`, `src/main/chat/uploads.ts`) für JPEG/PNG/WebP/PDF, Action-Cards werden einzeln bestätigt (`src/renderer/src/features/action-card.tsx`), und das Wochenbriefing (`src/main/briefing/index.ts`) liest exakt 7 Tage voraus.

Das UI folgt dem Designsystem „Warmes Papier & Tannengrün“ (`openspec/changes/designsystem`): `panel`-Karten, `Badge` (u. a. `warning`-Variante), `ConfirmDialog`, Kalender-Farbpalette `--cal-1` bis `--cal-4` getrennt von den Familienmitglied-Farben `--member-*`, sowie die GNOME-HIG-Einstellungsseite mit gekapselten Themenkarten und Sprungleiste.

## Goals / Non-Goals

**Goals:**
- Nahtlose Einbindung von `.ics`-Abos in die bestehende Kalender-Architektur (`WeekView`, `termine_lesen`, `briefing`) ohne Google-Pflicht.
- Ein-Schritt-Eingang für Elternbriefe, E-Mails und WhatsApp-Screenshots über das gesamte Fenster – ohne neuen Navigationspunkt.
- Vertrauenswürdige Bündel-Bestätigung, die das Sicherheitsmodell (Human-in-the-Loop, externe Kennzeichnung) visuell stärkt statt aufzuweichen.
- Spürbare Mental-Load-Entlastung im Wochenbriefing durch 45-Tage-Vorlauf, ohne den Prompt aufzublähen.

**Non-Goals:**
- Kein Gmail-OAuth und kein schreibender CalDAV-Client.
- Kein Volltext-Archiv aller E-Mails (nur gezielt hereingezogene `.eml`-Einzeldateien in `uploads/`).
- Keine Änderungen an der Hauptnavigation (weiterhin keine neuen Seiten für Feeds oder Elternbriefe).

## Decisions

### 1. Kalender-Aggregator im Main-Prozess statt getrennter Renderer-Abfragen
Eine kleine Fassade `src/main/calendars/index.ts` fasst Google-Kalender-Termine und zwischengespeicherte `.ics`-Feed-Termine zu einer einheitlichen `EventView[]`-Liste zusammen (`calendarId` für Feeds im Format `ics:<feedId>`). `WeekView`, das Chat-Tool `termine_lesen` und `briefings` nutzen alle diese eine Quelle.
- *Vorteil:* `WeekView` verteilt bestehende `--cal-1` bis `--cal-4` Farben automatisch auf Google-Kalender und `.ics`-Feeds, ohne Spezialfälle im Renderer; `calendar:week` liefert auch ohne Google-Konto sofort Feed-Termine (und zeigt bei fehlendem Google-Konto nur einen kompakten, optionalen Hinweis statt den Block zu sperren).
- *Alternative erwogen:* Getrennter IPC-Kanal `feeds:week` im Renderer. Verworfen: doppelte Sortier-, Tagesgruppierungs- und Farb-Logik.

### 2. `.ics`-Abruf, SSRF-Schutz und RFC-5545-Parsing
- **URL-Validierung & SSRF-Schutz:** Nur `https://` erlaubt. Vor dem Abruf wird der Hostname per `dns.lookup(..., { all: true })` aufgelöst; private/reservierte IPv4/IPv6-Bereiche (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`) werden blockiert. Umleitungen (`redirect: 'manual'`, max. 3 Sprünge) durchlaufen dieselbe Prüfung. Abruf-Größe hart begrenzt (z. B. 5 MB), Timeout 15 s.
- **Zugangsdaten:** Optionale HTTP-Basic-Auth (`user`, `pass`) für private Nextcloud-/CalDAV-`.ics`-Exporte liegt ausschließlich verschlüsselt in `safeStorage` unter `ics-feed-auth:<id>`.
- **Parsing:** Bewährte, kleine JS-Bibliothek (`ical.js` oder `node-ical` – Entscheidung bei Umsetzung anhand Bundle-Größe & TS-Typen, bevorzugt `ical.js` ohne `rrule`-Altlasten oder schlankes `node-ical`), die `VEVENT`, `DTSTART`/`DTEND`, `TZID`, `ALL-DAY` und `RRULE` (inkl. `EXDATE`) sauber auflöst.
- **Zwischenspeicher & Rhythmus:** `calendar_feeds` + `calendar_feed_events` (Expansion für `-1` bis `+60` Tage bei jedem Sync) in SQLite. Der bestehende 60-s-Scheduler in `src/main/index.ts` prüft nur Feeds, deren `lastFetchedAt` älter als 60 Minuten ist, und nutzt `ETag` / `If-Modified-Since`.
- **Externe Inhalte:** Jeder Aufruf von `termine_lesen`, der mindestens einen Google- oder `.ics`-Termin liefert, setzt `externalRead = true` (Auto-Approve für diesen Chat-Zug aus).

### 3. `.eml`-Upload & Elternbrief-Workflow (UI & UX)
- **Ablauf für die Familie (Zero-Friction):**
  1. Nutzer zieht ein PDF, Foto oder eine `.eml`-Datei irgendwo auf das App-Fenster (Dashboard oder Chat) *oder* drückt `Strg+V` mit einem Screenshot in der Eingabezeile.
  2. Beim Hineinziehen blendet ein ruhiges Vollfenster-Overlay in `bg-accent/85` mit gestricheltem `border-primary`-Rahmen ein: *„Loslassen, um an Family Brain zu übergeben (Foto, PDF oder E-Mail)“*.
  3. Die Datei wird sofort über `chat:upload` in `uploads/` gespeichert. War der Nutzer auf dem Dashboard, wechselt die App in den Chat, hängt die Datei an die Eingabe an und setzt – falls das Textfeld leer ist – einen sanften Standard-Prompt (*„Bitte lies diesen Anhang aus und schlage passende Termine, Aufgaben und Notizen vor.“*) bereit (oder sendet ihn erst auf Knopfdruck bzw. beim Drop direkt, damit der Nutzer noch einen Zusatz schreiben kann: **Entscheidung: Anhang einlegen + Fokus auf Eingabefeld mit vorausgefülltem Vorschlagstext**, damit nie versehentlich falsche Dateien sofort an den LLM-Anbieter gesendet werden!).
  - *Begründung gegen Auto-Senden beim Drop:* Datenschutz- und Kosten-Schutz – wer aus Versehen das falsche PDF fallen lässt, kann es vor dem Senden mit einem Klick auf `×` entfernen.
- **`.eml`-Verarbeitung (`src/main/chat/uploads.ts`):** Erkennung über MIME-Header (`From:`, `Subject:`, `Date:` + RFC-5322-Struktur, max. 10 MB). Speichert die rohe `.eml` lokal in `uploads/` und extrahiert beim Laden für das Modell (`toModelMessages`) ausschließlich `Subject`, `From` (Anzeigename), `Date` und `text/plain` (Fallback: HTML-Stripping ohne Skripte/Styles, hart gekürzt auf max. 16.000 Zeichen), klar in `<email-anhang>`-Begrenzung verpackt. Dateianhänge innerhalb einer `.eml` (z. B. eingebettete PDFs) werden in v1.1 kurz benannt (*„Hinweis: Diese E-Mail enthält 1 Anhang (elternbrief.pdf) – bei Bedarf separat hineinziehen“*), um Komplexität und Token-Explosion klein zu halten.
- **Skill `resources/prompts/skills/elternbrief-parser.md`:** Wird dem Chat-Systemprompt genau dann angehängt, wenn die aktuelle Unterhaltung einen Anhang (Bild, PDF, `.eml`) enthält. Er weist die KI an, in einem Zug alle relevanten Termine, Aufgaben (inkl. Vorbereitungen wie „Turnbeutel packen“ mit Datum *vor* dem Termin) und dauerhafte Infos (z. B. neue Telefonnummer der Lehrerin) als separate, klare Vorschläge anzulegen und in der Antwort übersichtlich zu gruppieren.

### 4. Bündel-Freigabe („Alle N bestätigen“) im UI
- **Platzierung:** Im Chat-Verlauf direkt oberhalb der Action-Cards einer Assistenten-Antwort, sobald `pendingCount >= 2`.
- **Visuelles Design (`designsystem`):** Kompakte `panel`-Leiste (`bg-accent/50 border-primary/25`):
  - Links: Klartext-Zusammenfassung (z. B. *„3 Vorschläge bereit: 2 Aufgaben, 1 Kalendertermin“*) + `warning`-Badge, sobald mindestens eine Karte `external` oder `calendar.create` ist (*„Enthält externe Aktionen“*).
  - Rechts: Primärbutton **„Alle 3 bestätigen“** (während Ausführung gesperrt mit Ladezustand) + sekundärer Ghost-Button **„Alle verwerfen“**.
- **Ausführung:** `actions:confirmAll(ids)` im Main-Prozess iteriert sequenziell über die übergebenen `pending`-IDs und liefert pro ID `{ id, ok, action | error }`. Bereits angewandte Aktionen bleiben bestehen, Stale-/Kalenderfehler stoppen nur die betroffene Karte. Keine Auto-Approve-Ausnahme: der Nutzer muss aktiv klicken.

### 5. Langzeit-Radar im Wochenbriefing (8–45 Tage)
- `src/main/briefing/index.ts` ruft zusätzlich:
  - Termine (Google + `.ics`) für Tag `+8` bis `+45`, gekürzt auf relevante Einträge (max. 40 Titel + Datum, ohne Detailtexte).
  - Offene Aufgaben mit Fälligkeit `+8` bis `+45`.
  - Den Familienkompass (`familienkompass.md`, gekappt auf `COMPASS_LIMIT`, bereits als Datenblock markiert), damit Geburtstage/Rhythmen ohne eigenen Kalendereintrag erkannt werden.
- `resources/prompts/skills/wochenbriefing.md` erhält Punkt 5: `## Bald im Blick` (optional, höchstens 3 Stichpunkte, max. 18 Zeilen Gesamtlänge des Briefings statt bisher 15).
- **Token-Kosten:** ~300–600 zusätzliche Input-Tokens 1× pro Woche (< 0,01 €/Monat).

### 6. UI-Integration in Einstellungen (`settings-page.tsx`)
In der bestehenden Themenkarte **„Kalender & Mobil“** (kein neuer Sprungleisten-Eintrag nötig) erscheint direkt unter „Google-Kalender“ ein klar getrennter Unterabschnitt **„Weitere Kalender (.ics-Abos)“**:
- Kompakter Einführungssatz: *„z. B. Müllkalender, Schulferien oder Vereinskalender – nur zum Lesen.“*
- Liste bestehender Abos: Farb-Punkt aus `--cal-*`, Name, Status-Badge (`Aktiv · vor 12 Min.` / `Fehler`), Ein/Aus-Switch, „Aktualisieren“-Icon, „Entfernen“ (mit `ConfirmDialog`).
- Aufklappbares Formular „Kalender-Abo hinzufügen“: Name, URL (`https://…`), optionaler Ausklapper „Zugangsdaten (falls der Link geschützt ist)“, Button „Prüfen & hinzufügen“.

## Risks / Trade-offs

- **[SSRF über DNS-Rebinding bei `.ics`-Abrufen]** → DNS-Auflösung und IP-Prüfung erfolgen unmittelbar vor dem Abruf; `redirect: 'manual'` prüft jedes Sprungziel erneut.
- **[Komplexe `RRULE`-Zeitzonen (Sommer-/Winterzeit)]** → Bewährte RFC-5545-Bibliothek mit IANA-Zeitzonen-Unterstützung nutzen und per Unit-Test auf DST-Übergang (März/Oktober) absichern.
- **[Versehentliches Senden privater Dateien beim Drag-and-Drop]** → Drop hängt die Datei nur an und fokussiert die Eingabezeile; gesendet wird erst nach Klick auf „Senden“ / Enter.
- **[Sammel-Bestätigung verleitet zum blinden Durchwinken bei Prompt-Injection]** → Jede einzelne Action-Card bleibt vollständig lesbar darunter sichtbar, die Sammel-Leiste zeigt die genaue Aufschlüsselung + `warning`-Badge, und Auto-Approve bleibt strikt ausgeschlossen.
- **[Erweiterung des Briefings um den Familienkompass]** → Kompass wird explizit als Daten-Block getrennt von Systemanweisungen übergeben; keine neuen Daten verlassen den Rechner (Kompass ging bereits im Ramp-up/Chat an denselben Anbieter).

## Migration Plan

1. Drizzle-Migration (`npm run db:generate -- --name calendar-feeds`) legt `calendar_feeds` und `calendar_feed_events` an; Pre-Migration-Backup greift automatisch in `openDatabase`.
2. Bestehende Installationen starten ohne eingerichtete Feeds unverändert; bestehende Uploads bleiben kompatibel.
3. Rücknahme: Tabellen können ignoriert/gedroppt werden, gespeicherte `ics-feed-auth:*`-Geheimnisse bleiben wirkungslos.
