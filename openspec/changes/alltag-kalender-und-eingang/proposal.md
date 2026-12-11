# Proposal

## Why

Die stärksten KI-Familienplaner im Markt (Sense, Milo, FamPilot, FamLife, TimeTree) nehmen Eltern vor allem drei wiederkehrende Belastungen ab: externe Alltags-Kalender ohne Google-Konto-Zwang (Müllkalender, Schulferien, Sportverein), das schnelle Übernehmen ganzer Elternbriefe/E-Mails/WhatsApp-Screenshots ohne Abtippen sowie das rechtzeitige Erinnern an Ereignisse mit Vorlaufzeit (Geburtstage, Ferienbetreuung, U-Untersuchungen). Family Brain kann all das vollständig lokal und ohne kostspieliges Google-CASA-Audit für Gmail abbilden – direkt integriert in die ruhige Oberfläche aus `designsystem`.

Meilenstein: **Nach M3 / Pilot-Ausbau (v1.1)** – unmittelbar nach Abschluss von Pilotphase und Designsystem, noch vor einem möglichen Gmail-Modul.

## What Changes

- **Nur-Lese-`.ics`-Kalender-Abos (Müllkalender, Schulferien, Verein, iCloud/Nextcloud-Export):**
  - Familien können beliebige `https://`-`.ics`-Kalender-URLs (optional mit Zugangsdaten in `safeStorage` für private Nextcloud-/CalDAV-Export-Links) abonnieren, benennen und ein-/ausblenden.
  - Termine erscheinen nahtlos neben dem Google Kalender in der Wochenansicht (`WeekView`, Kalender-Palette `--cal-1` bis `--cal-4`), in Chat-Abfragen (`termine_lesen`) und im Wochenbriefing – auch komplett ohne verbundenes Google-Konto.
  - Lokaler Abruf mit SSRF-Schutz (keine privaten/Loopback-Ziele), strikte Kennzeichnung aller Feed-Texte als externe Inhalte (deaktiviert Auto-Approve im Chat-Zug).
- **Zero-CASA-Eingang: Globales Drag-and-Drop, `Strg+V`-Einfügen, `.eml`-Dateien & `elternbrief-parser`-Skill:**
  - Eltern ziehen Fotos, PDFs, Screenshots oder gespeicherte E-Mails (`.eml`) direkt auf das App-Fenster (Dashboard oder Chat) oder fügen Screenshots mit `Strg+V` ein.
  - Der neue Skill `resources/prompts/skills/elternbrief-parser.md` (bereits in `projektbeschreibung_family_brain.md` §9 vorgesehen) extrahiert aus einem Dokument gebündelt Termine, Aufgaben (inkl. Vorbereitungs-Aufgaben wie „Turnbeutel packen“, „5 € mitgeben“) und dauerhaftes Wissen.
- **Bündel-Freigabe für mehrere Action-Cards („Alle N bestätigen“):**
  - Schlägt die KI in einer Antwort mehrere Aktionen vor (typisch beim Elternbrief), erscheint eine ruhige Sammel-Leiste oberhalb der Karten mit klarer Zusammenfassung („2 Aufgaben, 1 Termin“), sichtbarem Hinweis bei externen Aktionen und einem Knopf „Alle N bestätigen“. Einzelne Karten lassen sich vorab bearbeiten oder verwerfen.
- **Langzeit-Radar im Wochenbriefing (`## Bald im Blick`, 8–45 Tage):**
  - Das Wochenbriefing schaut neben den nächsten 7 Tagen zusätzlich 8 bis 45 Tage voraus (Google Kalender, `.ics`-Feeds, Aufgaben und Familienkompass) und hebt bei Bedarf bis zu 3 Ereignisse mit Vorlaufzeit hervor.

Nicht im Scope:
- Direktes Lesen/Senden über Gmail-API (bleibt eigene Entscheidung wegen jährlichem CASA-Audit).
- Schreibender Zwei-Wege-CalDAV-Abgleich (`.ics`-Abos sind strikt lesend; Terminanlage läuft weiter über Google Kalender).
- Automatische Freigabe (Auto-Approve) für Bündel-Aktionen oder Aktionen aus Anhängen/Feeds.
- Eigene E-Mail-Weiterleitungsadresse über einen Family-Brain-Cloud-Server (widerspricht Local-First).

## Capabilities

### New Capabilities
- `calendar-feeds`: Abonnieren, lokales Zwischenspeichern, Prüfen und Anzeigen von Nur-Lese-`.ics`-Kalender-Feeds inkl. SSRF-Schutz, sicherer Ablage optionaler Zugangsdaten und Behandlung als externe Inhalte.

### Modified Capabilities
- `chat`: Globales Drag-and-Drop und Zwischenablage-Einfügen (Dashboard & Chat), Unterstützung für `.eml`-E-Mail-Dateien als lokalen Upload sowie gebündelte Elternbrief-Auswertung über den Skill `elternbrief-parser.md`.
- `action-approval`: Sammel-Bestätigung („Alle N bestätigen“) für mehrere ausstehende Action-Cards desselben Chat-Zugs bei gleichbleibender Pflicht zur bewussten Freigabe.
- `weekly-briefing`: Erweiterung um einen 45-Tage-Vorlauf („Bald im Blick“) unter Einbeziehung von `.ics`-Feeds, Aufgaben und Familienkompass.

## Impact

- **Main-Prozess:** Neues Modul `src/main/calendars/ics.ts` (Fetch, SSRF-Prüfung, RFC-5545-Parsing inkl. `RRULE`-Expansion für den Abfragezeitraum, SQLite-Cache); `.eml`-Parser in `src/main/chat/uploads.ts`; neuer Skill `resources/prompts/skills/elternbrief-parser.md`; Anpassungen in `src/main/chat/index.ts`, `src/main/chat/actions.ts`, `src/main/briefing/index.ts`, `src/main/index.ts`.
- **Datenbank:** Neue Migration für `calendar_feeds` (Metadaten, ETag/Last-Modified, letzter Abruf, Fehlerstatus) und zwischengespeicherte `calendar_feed_events`. Optionale Feed-Zugangsdaten ausschließlich in `safeStorage`.
- **Shared / IPC:** Neue Kanäle `feeds:list`, `feeds:add`, `feeds:update`, `feeds:remove`, `feeds:refresh` sowie `actions:confirmAll`; `calendar:week` liefert zusammengeführte Google- + `.ics`-Termine.
- **Renderer (Designsystem-konform):**
  - Globale Drop-Zone mit ruhigem Tannengrün-Rahmen über dem App-Fenster (`App.tsx`), `onPaste` auf Dashboard-Eingabe und Chat.
  - Sammel-Leiste in `chat.tsx` mit `warning`-Badge bei externen Inhalten/Terminen.
  - Abschnitt „Kalender-Abos (.ics)“ in der bestehenden Einstellungskarte „Kalender & Mobil“ (`settings-page.tsx`).
- **Datenschutz (`site/datenschutz.html`):** Neuer Datenfluss dokumentiert – die App ruft vom Nutzer eingetragene `.ics`-URLs per HTTPS ab (dabei sieht der jeweilige Anbieter die IP-Adresse und ggf. den geheimen Kalender-Link).
