# Proposal

## Why

Nicht-technische Familien möchten ihre App nicht erst durch Einstellungsmenüs und kommunale Webportale klicken müssen, wenn sie einfach im Chat sagen können: *„Such mir den Müllkalender für unsere Stadt und füg ihn hinzu“*, *„Verschieb das Wochenbriefing auf Samstag 10 Uhr“* oder *„Mach die App dunkel“*. Gleichzeitig ist das ein besonders sicherheitskritischer Bereich: Eine KI (oder eingeschleuster Text aus dem Web) darf niemals eigene Schutzmechanismen aushebeln, Geheimnisse lesen oder unbemerkt Daten an fremde URLs senden. Dieser Change definiert daher eine streng begrenzte, bestätigungspflichtige App-Konfiguration per Chat plus eine optionale, isolierte Web-Suche.

Meilenstein: **Nach M3 / v1.2 (Komfort-Ausbau nach `alltag-kalender-und-eingang`)** – nutzt die bereits umgesetzten `.ics`-Kalender-Abos (`src/main/calendars/feeds.ts`) und die streng validierten Einstellungen (`src/main/settings-patch.ts`).

## What Changes

- **Sichere App-Konfiguration per Chat (`llm-app-config`):**
  - Die KI kann ungefährliche Alltagseinstellungen lesen (`einstellungen_lesen` – ohne Keys, Tokens, E-Mails, `backupFolder` oder `autoApproveLocal`) und gezielte Änderungen als **zwingend bestätigungspflichtige Action-Cards** vorschlagen:
    - **`.ics`-Kalender-Abos:** neues Abo vorschlagen (`feed.add`), ein-/ausblenden oder umbenennen (`feed.update`), entfernen (`feed.remove`).
    - **Alltags-Einstellungen (`settings.update`):** Wochenbriefing-Termin (`briefing`), Erscheinungsbild (`theme`), Elternnamen (`profiles`), sichtbare/Ziel-Google-Kalender (`calendars`, nur aus tatsächlich verbundenen Kalendern; das Modell sieht Namen und Kürzel, nie die Kalender-IDs bzw. E-Mail-Adressen) und Autostart (`autostart`).
  - **Harte Sperrliste (nie per LLM änderbar):** `provider`, `models`, `autoApproveLocal`, `crashReports`, `backupFolder`, Backup-Wiederherstellung, OAuth-Verbindungen (Google, Notion, ChatGPT), `mcpServer` sowie alle Einträge in `safeStorage`.
  - **Immer Bestätigungspflicht (nie Auto-Approve):** Konfigurations- und Abo-Vorschläge erscheinen immer als Action-Card mit transparenter *Vorher → Nachher*-Anzeige bzw. voller Feed-URL, Host und Termin-Vorschau; nach Bestätigung übernimmt die Oberfläche die Änderung sofort live.
- **Optionale, isolierte Web-Suche im Chat (`chat-web-search`):**
  - Neuer, standardmäßig **ausgeschalteter** Opt-in-Schalter in den Einstellungen (Karte „KI“): **„Web-Suche im Chat erlauben“** mit klarem Hinweis zu Datenschutz und möglichen Anbieter-Suchkosten.
  - Läuft als isolierter Sub-Aufruf (`web_suchen`) über das native Suchwerkzeug des gewählten Anbieters (Anthropic `webSearch`, OpenAI `webSearch`, Gemini `googleSearch`; sauberer Fallback, falls ein Anbieter oder das ChatGPT-Abo keine Web-Suche zulässt).
  - **Datensparsamkeit:** Der Such-Sub-Aufruf erhält ausschließlich den Suchbegriff (max. 120 Zeichen, eine Zeile), nie automatisch Chat-Verlauf, Familienkompass, Kindernamen oder Kalenderdaten. Weil die KI den Suchbegriff selbst formuliert, bleibt ein Restrisiko; es wird offen dokumentiert. Nach externem Inhalt im Zug (Upload, Mail, Foto) ist die Suche gesperrt. Max. 3 Suchen pro Zug (Kostenschutz); jede Web-Suche markiert den gesamten Chat-Zug als externen Inhalt (`externalRead = true`, sperrt Auto-Approve).
- **Sichere `.ics`-Vorabprüfung & realistischer Müllkalender-Fallback:**
  - Kommt eine `.ics`-URL **wortgleich** aus den strukturierten Quellen der Suche desselben Zugs oder direkt aus der Nutzernachricht, prüft Family Brain sie vor der Action-Card über die bestehende SSRF-sichere `ics.ts`-Logik und zeigt echte Beispiel-Termine (*„24 Termine gefunden, z. B. Restmüll (16.12.)“*) auf der Karte an. Vom Modell frei zusammengesetzte URLs werden **nie** vor der Bestätigung abgerufen (Schutz gegen Daten-Exfiltration über URL-Parameter).
  - Bietet eine Gemeinde nur ein interaktives Abfallportal (Auswahl von Straße/Hausnummer im Browser), nennt die KI ehrlich den offiziellen Portal-Link statt eine `.ics`-URL zu erfinden; der Nutzer kann die dort erzeugte `.ics`-URL anschließend einfach in den Chat kopieren.

Nicht im Scope:
- Änderung von Sicherheits-, Datenschutz-, Anbieter-, OAuth-, Backup- oder MCP-Einstellungen über das LLM.
- Automatisches Ausfüllen kommunaler Webformulare (kein Headless-Browser / kein Scraping hinter Formularen oder CAPTCHAs).
- Konfiguration über externe Clients am lokalen MCP-Server (bleibt getrennt; keine stillen externen Feed-Registrierungen über MCP).
- Standardmäßig eingeschaltete Web-Suche (bleibt strikt Opt-in).

## Capabilities

### New Capabilities
- `llm-app-config`: Positivlisten-basierte, immer bestätigungspflichtige Konfiguration ausgewählter Alltagseinstellungen und `.ics`-Kalender-Abos per Chat inkl. Vorher-/Nachher-Action-Card, Exfiltrationsschutz bei Feed-Prüfungen und sofortiger Live-Übernahme in der Oberfläche.
- `chat-web-search`: Optional aktivierbare, kontextisolierte Web-Suche über den gewählten KI-Anbieter mit Suchlimit, Pflicht-Kennzeichnung als externer Inhalt und ehrlichem Fallback bei interaktiven Gemeindeportalen.

### Modified Capabilities
- `action-approval`: Erweitert die zwingende Bestätigungspflicht auf alle Konfigurations- und Kalender-Abo-Vorschläge (nie Auto-Approve) mit Vorher-/Nachher- bzw. URL-/Vorschau-Darstellung.
- `app-settings`: Ergänzt den standardmäßig ausgeschalteten Opt-in-Schalter „Web-Suche im Chat erlauben“ in der Karte „KI“.

## Impact

- **Main-Prozess:**
  - Neues Modul `src/main/ai/web-search.ts` (anbieterspezifischer, isolierter Such-Sub-Aufruf für Anthropic, OpenAI, Gemini + sauberer Fallback für ChatGPT-Abo).
  - Streng begrenzte LLM-Konfigurations-Allowlist in `src/main/settings-patch.ts` (`parseLlmSettingsPatch`) und neue Action-Typen (`settings.update`, `feed.add`, `feed.update`, `feed.remove`) in `src/shared/chat.ts` und `src/main/chat/actions.ts`.
  - Neue Chat-Tools (`einstellungen_lesen`, `einstellung_vorschlagen`, `kalender_abo_vorschlagen`, `kalender_abo_aendern`, `kalender_abo_entfernen`, `web_suchen`) in `src/main/chat/index.ts`; Erweiterung von `resources/prompts/chief-of-staff.md`.
- **Shared / Einstellungen:** Neues Feld `webSearchEnabled: boolean` (Standard `false`) in `src/shared/settings.ts` – keine DB-Migration nötig.
- **Renderer (Designsystem-konform):**
  - Neue Darstellungen in `src/renderer/src/features/action-card.tsx` (Vorher → Nachher für `settings.update`; Name, volle URL, Host, Beispiel-Termine und `warning`-Badge für `feed.add`).
  - Live-Aktualisierung von `settings` in `App.tsx` nach Bestätigung einer `settings.update`-Action-Card.
  - Opt-in-Schalter „Web-Suche im Chat erlauben“ in der Karte „KI“ (`settings-page.tsx`).
- **Datenschutz (`site/datenschutz.html`):** Aktualisierung von Abschnitt 3 („KI-Anbieter“) um die optionale Web-Suche sowie Präzisierung beim Abschnitt „Kalender-Abos (.ics)“ zur einmaligen `.ics`-Formatprüfung unveränderter Suchtreffer-URLs.
