# Proposal

## Why

Auswertungen realer Eltern-Erfahrungen auf Reddit (`r/workingmoms`, `r/Parenting`, `r/Eltern`) und in deutschsprachigen Elternblogs zeigen, warum die meisten Familienplaner nach wenigen Wochen aufgegeben werden: Eine Person bleibt alleinige „Datenerfasserin“, Eltern-WhatsApp-Gruppen erzeugen täglichen Grundstress, Firmen-Outlook und Familienkalender laufen auseinander, und erst eine kurze gemeinsame Sonntags-Abstimmung plus klare Bereichs-Zuständigkeiten entlasten den Mental Load spürbar. Family Brain kann diese fünf konkreten Erkenntnisse ohne neue App-Komplexität und strikt lokal-first in die bestehenden Workflows integrieren.

Meilenstein: **Nach M3 / v1.2–v2 (Eltern-Alltag & gemeinsame Koordination)** – aufbauend auf `designsystem`, `alltag-kalender-und-eingang` und `familien-listen-und-ueberblick`.

## What Changes

- **Geführter „Sonntags-Sync“ (10-Minuten-Wochenabgleich für beide Eltern):**
  - Direkt auf der Wochenbriefing-Karte erscheint ein optionaler Einstieg **„Woche gemeinsam durchgehen“** (wechselt ruhig in eine 4-Schritte-Ansicht im Modus „Gemeinsam“): (1) Engpässe & Hol-/Bring-Lücken der kommenden 7 Tage klären, (2) offene und überfällige Aufgaben blitzschnell zuweisen, verschieben oder abhaken, (3) volle Abende im Blick (optional verknüpft mit dem Essensplan), (4) Vorlauf-Punkte der nächsten 2–6 Wochen prüfen.
- **Zuständigkeitsbereiche („Light Fair Play“ über `familienkompass.md`):**
  - Die im Familienkompass festgehaltenen Zuständigkeitsbereiche (z. B. *Kinderarzt & Impfungen → Ben*, *Kita & Schule → Anna*) dienen der KI automatisch als Standard-Zuständigkeit bei neuen Aufgabenvorschlägen – statt dass ein Elternteil jede Aufgabe manuell umhängen muss.
  - Eine ruhige, sachliche Übersicht **„Wer kümmert sich um was?“** (ohne Punkte, ohne Wertung) ergänzt den Aufgaben-Spiegel und lässt sich dort direkt pflegen.
- **Eltern-Gruppenchat-Rauschfilter (WhatsApp / Kita-Apps):**
  - Ein schneller Einstieg im Chat (**„Gruppenchat filtern“**) erlaubt das Einfügen langer, unübersichtlicher Chat-Verläufe (z. B. 40 Nachrichten aus der Kita-/Klassen-Gruppe).
  - Der Text wird strikt als externer Inhalt (`external: true`, nie Auto-Approve) behandelt, anhand von `familienkompass.md` (Namen der Kinder, Gruppe/Klasse, Allergien) gefiltert und auf die wirklich relevanten Termine, Mitbringsel und Aufgaben als Action-Cards verdichtet.
- **Arbeits- & Schicht-Ausnahmen gegen Hol-/Bring-Rhythmus prüfen:**
  - Eltern melden im Chat oder Dashboard einfach eine Ausnahme (*„Ich bin Do–Fr auf Dienstreise“*, *„Dienstag Meeting bis 18:30“*), ohne ihren gesamten Firmen-Outlook-Kalender verknüpfen zu müssen.
  - Die KI prüft die Ausnahme gegen den Wochenrhythmus im Familienkompass sowie die Kalendertermine und schlägt gezielt Vertretungs-Termine oder Aufgaben zur Bestätigung vor.
- **Optionale Partner-Termin-Einladung (RSVP) – Brücke zum Firmen-Outlook:**
  - In den Einstellungen kann optional je Elternteil eine E-Mail-Adresse für Kalender-Einladungen hinterlegt werden (rein lokal in SQLite, gelangt **niemals** an KI-Anbieter oder Absturzberichte).
  - Auf Kalender-Action-Cards erscheint dann eine optionale Checkbox **„Auch [Elternteil] per Termin-Einladung informieren“**: Bei Bestätigung sendet Google Calendar eine normale Kalendereinladung (`attendees`), sodass kritische Familientermine sofort auch im Firmen-Outlook oder Apple-Kalender des anderen Elternteils landen.
- **Ruhige Abend-Abdunklung im Tafel-Modus (Design-Erkenntnis gegen Bildschirm-Müdigkeit):**
  - Ergänzt `familien-listen-und-ueberblick` (`ambient-board`) um eine optionale ruhige Abend-Darstellung, damit ein Küchenbildschirm abends nicht nach „unerledigter Hausarbeit“ schreit.

Nicht im Scope:
- Direkte Anbindung an Firmen-Microsoft-365-/Outlook-Konten (OAuth/Admin-Freigabe in Unternehmen scheitert im Alltag ohnehin).
- Automatisches Mitlesen von WhatsApp über inoffizielle Schnittstellen (Verstoß gegen WhatsApp-AGB und Datenschutz; Einfügen bleibt bewusst manuell).
- Gamification, Punktesysteme oder starre 100-Karten-Verwaltung für Hausarbeit.
- Versand von E-Mails über einen eigenen Family-Brain-Server (Termin-Einladungen sendet ausschließlich das eigene Google-Calendar-Konto der Familie).

## Capabilities

### New Capabilities
- `sunday-sync`: Geführter 4-Schritte-Wochenabgleich („Woche gemeinsam durchgehen“) direkt aus der Wochenbriefing-Karte für eine 10-minütige gemeinsame Abstimmung beider Eltern.
- `domain-ownership`: Leichte, nicht-starre Zuständigkeitsbereiche aus dem Familienkompass als Standard-Zuständigkeit für KI-Aufgabenvorschläge sowie ruhige Übersicht „Wer kümmert sich um was?“.
- `group-chat-filter`: Rauschfilter für kopierte Eltern-Gruppenchats (WhatsApp, Kita-Apps) mit Filterung nach Familienkompass und strenger Behandlung als externer Inhalt.

### Modified Capabilities
- `google-calendar`: Optionale Termin-Einladung (`attendees`) an die hinterlegte E-Mail-Adresse des anderen Elternteils bei bestätigten Kalender-Action-Cards, um Firmen-Outlook/Apple-Kalender ohne Konto-Sync einzubinden.
- `chat`: Prüfung von Arbeits-/Schicht-Ausnahmen gegen den Hol-/Bring-Rhythmus aus Familienkompass und Kalender sowie Nutzung der Zuständigkeitsbereiche als Standard-Zuständigkeit bei `aufgabe_anlegen`.
- `app-settings`: Optionale, lokale E-Mail-Adressen je Elternprofil für Kalender-Einladungen (nie an KI-Modelle oder Telemetrie weitergegeben).

## Impact

- **Main-Prozess:** Erweiterung von `src/main/google/calendar.ts` (`attendees` + `sendUpdates: 'all'` in `events.insert`), Validierung optionaler Profil-E-Mails in `src/shared/settings.ts` & `settings:update`, neuer Skill `resources/prompts/skills/gruppenchat-filter.md`, Erweiterung von `resources/prompts/chief-of-staff.md` (Zuständigkeitsbereiche & Arbeits-Ausnahmen), optionaler Daten-Helper für den Sonntags-Sync (`src/main/briefing/`).
- **Shared / IPC:** Optionale `inviteEmail?: string` im `calendar.create`-Payload (nur bei expliziter Nutzer-Checkbox, nie frei vom LLM wählbar!); keine DB-Migration nötig (Einstellungen liegen als Key-Value-JSON, Zuständigkeitsbereiche im Familienkompass).
- **Renderer (Designsystem-konform):**
  - `SundaySyncDialog` (aufrufbar über Button auf `BriefingCard`),
  - Schnell-Chip „Gruppenchat filtern“ im Chat-Eingabebereich (`chat.tsx`),
  - kompakte Karte „Wer kümmert sich um was?“ im Aufgaben-Spiegel,
  - optionale Checkbox „Auch [Name] per Termin-Einladung informieren“ auf Kalender-Action-Cards (`action-card.tsx`),
  - zwei optionale E-Mail-Felder in der Einstellungs-Karte „Erscheinungsbild & Familie“ (`settings-page.tsx`).
- **Datenschutz (`site/datenschutz.html`):** Abschnitt 4 („Google Kalender“) ergänzt, dass bei aktiv gewählter Termin-Einladung die lokal hinterlegte E-Mail-Adresse des anderen Elternteils als Teilnehmer an Google Calendar übergeben wird (und niemals an KI-Anbieter geht).
