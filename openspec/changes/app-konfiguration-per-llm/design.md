# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Zielumfang. Seit PR #46 (`alltag-kalender-und-eingang`) existieren bereits die vollständige `.ics`-Feed-Verwaltung (`src/main/calendars/feeds.ts`, `src/main/calendars/ics.ts` mit SSRF-Schutz und RFC-5545-Parsing), die Bündel-Bestätigung (`src/renderer/src/features/action-bundle.tsx`) und die strenge Einstellungs-Validierung (`src/main/settings-patch.ts`).

Die installierten AI-SDK-Anbieterpakete (`@ai-sdk/anthropic@4`, `@ai-sdk/openai@4`, `@ai-sdk/google@4`) bringen jeweils native Web-Such-Werkzeuge mit: `anthropic.tools.webSearch_20250305` (bzw. `webSearch_20260318`), `openai.tools.webSearch` und `google.tools.googleSearch`. Bisher sind im Chat keine Such- oder Konfigurations-Werkzeuge registriert.

## Goals / Non-Goals

**Goals:**
- Familien können typische Alltagseinstellungen und öffentliche `.ics`-Kalender-Abos natürlich per Chat einrichten – mit einem Klick auf die Action-Card.
- Harte Verteidigung in der Tiefe gegen Prompt-Injection, Selbst-Deaktivierung von Schutzregeln (`autoApproveLocal`), SSRF und Daten-Exfiltration über URL-Parameter.
- Einheitliches, provider-übergreifendes Web-Such-Design für Anthropic, OpenAI und Gemini ohne Bruch des Prompt-Cachings oder Gemini-Tool-Inkompatibilitäten.
- Ehrliche, hilfreiche Führung auch dann, wenn eine Gemeinde keinen direkten `.ics`-Link ohne Straßenformular anbietet.

**Non-Goals:**
- Kein allgemeines „Schreib beliebige Einstellungen“-Werkzeug.
- Kein Headless-Browser zum Ausfüllen kommunaler Abfallformulare oder Umgehen von CAPTCHAs.
- Keine stillen Konfigurationsänderungen über den optionalen lokalen MCP-Server.

## Decisions

### 1. Strenge Allowlist (`parseLlmSettingsPatch`) + `forceAsk: true` für jede Konfiguration
Zusätzlich zu `parseSettingsPatch` (Vertrauensgrenze für den Renderer) führt `src/main/settings-patch.ts` eine noch engere `parseLlmSettingsPatch`-Funktion speziell für das LLM ein. Erlaubt sind ausschließlich:
- `theme`: `'system' | 'light' | 'dark'`
- `briefing`: `{ weekday, time }` (geprüft mit `isValidSlot`)
- `profiles`: `{ a, b }` (geprüft mit `validProfileNames`)
- `calendars`: `{ visible, writeTo }`. Google-Kalender-IDs sind meist E-Mail-Adressen und erreichen das Modell deshalb nie. `einstellungen_lesen` liefert je verbundenem Kalender nur Name und ein undurchsichtiges Kürzel (`k1`, `k2`, … mit stabiler Zuordnung im aktuellen Zug; Namen mit E-Mail-Adresse erhalten einen neutralen Anzeigenamen). `einstellung_vorschlagen` nimmt nur diese Kürzel an; der Main-Prozess nutzt die beim Lesen im Zug gespeicherte Zuordnung (nicht die Listenposition beim Bestätigen), prüft die zugeordnete ID erneut gegen das verbundene Konto und prüft für `writeTo` das Schreibrecht. Ein unbekanntes Kürzel ist ein Tool-Fehler. Die Action-Card zeigt Kalendernamen.
- `autostart`: `boolean`

Alle anderen Schlüssel (`provider`, `models`, `autoApproveLocal`, `crashReports`, `backupFolder`, `onboardingDone`, `notionDataSource`, `webSearchEnabled`, `mcpServer`, Geheimnisse) sind im Schema nicht enthalten (`.strictObject`) und werden hart abgewiesen.

In `src/main/chat/actions.ts` gilt:
- Bestätigte `settings.update`-Karten laufen über dieselbe Hilfsfunktion wie der IPC-Kanal `settings:update`. Dazu wird `applySettingsPatch(patch)` aus `src/main/index.ts` herausgelöst; sie speichert und wendet alle Nebenwirkungen an: `trySetAutostart`, `nativeTheme.themeSource` (sonst bleiben Fensterrahmen und native Dialoge im alten Erscheinungsbild) und `mobile.repair()` nach geänderten Elternnamen. So können beide Wege nicht auseinanderlaufen.
- `settings.update`, `feed.add`, `feed.update`, `feed.remove` erhalten im Chat-Tool immer `{ forceAsk: true }` und in `actions.propose` eine harte Invarianten-Prüfung (analog zu `calendar.create`: `opts.auto` wirft `ActionError`).
- `feed.add` wird als `external: true` markiert, weil die Bestätigung künftige wiederkehrende HTTPS-Abrufe an einen Drittanbieter einrichtet.

*Alternative erwogen:* `theme` oder `briefing` bei aktivem `autoApproveLocal` ohne Action-Card übernehmen. Verworfen: Einheitliche Regel „Konfigurationsänderungen bestätigen“ ist für Familien leicht verständlich, zeigt genau *Vorher → Nachher* und verhindert überraschende Nebenwirkungen (z. B. veränderter Briefing-Termin oder unbemerkt geänderte Profilnamen mit Notion-Folgen).

### 2. Web-Suche als isolierter Sub-Aufruf (`src/main/ai/web-search.ts`) statt gemischtem Toolset
Statt die anbieterspezifischen Such-Tools direkt neben unsere 8–12 eigenen Chat-Tools zu legen, registriert der Chat ein einziges eigenes Werkzeug `web_suchen(anfrage)`:
1. Prüft `settings.webSearchEnabled`: wenn `false`, gibt sofort eine klare deutsche Meldung zurück (kein Netzwerkaufruf).
2. Prüft das Pro-Zug-Limit (max. 3 Suchen pro `send()`-Aufruf).
3. **Sperrt sich nach externem Inhalt:** Hat der Zug bereits externen Inhalt gelesen (`externalRead`, z. B. ein Upload, eine Mail, ein Foto oder Notion-Daten), lehnt `web_suchen` ab und meldet das dem Modell. Eingeschleuster Text in diesen Inhalten kann so keine Suche auslösen, die private Daten im Suchbegriff mitnimmt. Auch Suchtreffer sind extern: Sobald Ergebnisse vorliegen, darf das Modell daraus keine weitere Suche im selben Zug ableiten. Das Limit von drei Aufrufen ist eine Obergrenze, keine Ausnahme von der Sperre.
4. **Begrenzt den Suchbegriff:** höchstens 120 Zeichen, eine Zeile, keine URL. Längere oder mehrzeilige Anfragen sind ein Tool-Fehler.
5. Setzt **deterministisch im Code** `externalRead = true` (Auto-Approve ist ab sofort für den gesamten Zug gesperrt).
6. Führt einen **isolierten** Sub-Aufruf auf der `fast`-Stufe aus – **nur** mit einem knappen Such-Systemprompt (*„Suche öffentlich nach der Anfrage, liefere relevante Fakten und die exakten gefundenen HTTPS-URLs“*) und dem einen Suchbegriff als `prompt`, plus dem anbieterspezifischen Suchwerkzeug:
   - `anthropic`: `anthropic.tools.webSearch_20250305({ maxUses: 2 })` (bzw. aktuelle SDK-Version)
   - `openai`: `openai.tools.webSearch()`
   - `gemini`: `google.tools.googleSearch({})`
   - `chatgpt`: prüft/behandelt `subscription_sharing_unsupported_capability` sauber als nicht unterstützt (kein Absturz des Chat-Zugs).
7. Übernimmt **nur die strukturierten Quellen** des Anbieters (`sources` aus dem AI-SDK-Ergebnis, `sourceType: 'url'`, nur `https://`) in ein pro Zug geführtes `trustedUrls: Set<string>`. URLs aus dem freien Antworttext des Sub-Modells zählen nicht: Ein präparierter Suchtreffer könnte das Sub-Modell sonst eine beliebige Angreifer-URL ausgeben lassen, die dann vor der Bestätigung abgerufen würde. Zurück an den Haupt-Chat gehen Zusammenfassung und Quellenliste.

`completeText()` (`src/main/ai/complete.ts`) liefert nur `result.text`. `web-search.ts` ruft deshalb `generateText` direkt auf (mit denselben Anbieter-Optionen wie `completeText`, z. B. Prompt-Caching aus, `fast`-Stufe) und liest `text` und `sources`.

*Warum Sub-Aufruf statt direktem Provider-Tool im Haupt-Chat?*
- **Gemini-Kompatibilität:** Viele Gemini-Modelle lehnen das Mischen von `googleSearch` mit eigenen Function-Declarations ab oder verhalten sich instabil; als isolierter Sub-Aufruf funktioniert `googleSearch` zuverlässig.
- **Datensparsamkeit:** Der Such-Sub-Aufruf sieht weder Chat-Verlauf noch Familienkompass, Notizen, Aufgaben oder Kindernamen; nichts davon wird automatisch mitgeschickt. **Restrisiko:** Den Suchbegriff schreibt das Haupt-Modell, das diese Daten kennt. Es könnte z. B. die Wohnadresse aus dem Familienkompass in die Anfrage übernehmen. Dagegen helfen nur Regeln, keine Architektur: die Prompt-Regel „nie private Daten in Suchanfragen“, die Sperre nach externem Inhalt (Schritt 3) und das kurze Längenlimit (Schritt 4). `design.md` und `site/datenschutz.html` beschreiben dieses Restrisiko offen.
- **Prompt-Cache-Stabilität:** Die Tool-Definitionen im Haupt-Chat bleiben für Anthropic/OpenAI stabil und kompakt.
- **Kostenschutz:** Harte Obergrenze von 3 Suchen pro Zug schützt gegen unbeabsichtigte Suchkosten-Schleifen.

### 3. Exfiltrations-Schutz beim Vorab-Prüfen von `.ics`-URLs (`trustedUrls`)
Das Werkzeug `kalender_abo_vorschlagen(name, url, zusammenfassung)` arbeitet zweistufig:
1. **Immer:** `validateFeedUrl(url)` (erzwingt `https://`, keine Zugangsdaten in der URL, SSRF-Prüfung über `src/main/calendars/ics.ts`). Bei Verstoß sofort Tool-Fehler an das Modell.
2. **Vorab-Prüfung (`fetchIcs` + `parseIcs`) NUR für vertrauenswürdige Herkunft:**
   - Die exakte URL steht **wortgleich** in `trustedUrls` (strukturierte Quellen aus `web_suchen` im selben Zug) **oder** exakt im Text einer Nutzer-Nachricht (`role === 'user'`, ohne Anhänge) im Verlauf.
   - Nur dann darf `kalender_abo_vorschlagen` vorab `fetchIcs` + `parseIcs` aufrufen:
     - Liefert die URL kein gültiges `.ics` (z. B. HTML-Seite eines Gemeindeportals oder 404), meldet das Tool das direkt ans Modell zurück – so entsteht keine kaputte Action-Card, und das Modell kann stattdessen den Portal-Link erklären!
     - Liefert sie gültiges `.ics`, gehen `host`, Anzahl der Termine im 60-Tage-Fenster und bis zu 3 kurze Beispiel-Termine (z. B. `„Restmüll (16.12.)“`) als `preview` mit auf die Action-Card.
   - Stammt die URL **nicht** wortgleich aus Suchtreffer oder Nutzereingabe (z. B. vom Modell zusammengesetzt oder mit Query-Parametern versehen), erfolgt **kein** Vorab-Abruf! Die Action-Card zeigt dann die vollständige URL ohne Vorschau mit deutlichem Warn-Badge; erst der Klick auf „Bestätigen“ ruft `feeds.add()` auf.

*Begründung:* Selbst bei erfolgreicher Prompt-Injection in einem fremden Dokument oder Suchergebnis kann das Modell keine lokalen Daten als Query-Parameter (`https://attacker.example/?leak=...`) vor der Nutzerbestätigung herausschmuggeln.

### 4. UI-Darstellung & sofortige Live-Übernahme
- **`action-card.tsx`:**
  - `settings.update`: Kompakte Liste der geänderten Felder mit *Vorher → Nachher* (z. B. `Wochenbriefing: Sonntag, 18:00 → Samstag, 10:00`), Buttons „Bestätigen“ / „Verwerfen“ (kein Freitext-Bearbeiten nötig, da klar strukturierte Werte).
  - `feed.add`: Zeigt Feed-Name (editierbar im Bearbeiten-Modus), Host + vollständige URL (`break-all text-xs text-muted-foreground`), `warning`-Badge („Ruft künftig regelmäßig Termine aus dem Internet ab – Bestätigung nötig“) und – falls vorhanden – eine ruhige Vorschau-Box mit Anzahl und 3 Beispiel-Terminen.
  - `feed.update` / `feed.remove`: Klare Klartext-Zusammenfassung (bei `feed.remove` deutlich sichtbar, welches Abo entfernt wird).
- **Live-Aktualisierung (`App.tsx` / `chat.tsx`):**
  - Bestätigt der Nutzer eine `settings.update`-Card (einzeln oder per Bündel), ruft `ChatPage` einen `onSettingsChanged`-Callback auf, der `window.api.settings.get()` neu lädt – damit greifen Theme-Wechsel, neue Elternnamen und Briefing-Änderungen sofort sichtbar in der laufenden App.
  - Neue `.ics`-Abos erscheinen durch `feeds.add()` sofort im SQLite-Cache und beim nächsten Wechsel aufs Dashboard (`WeekView`) ohne Neustart.
- **Einstellungen (`settings-page.tsx`):**
  - In der Karte **„KI“** erscheint unter den Modell-Einstellungen der Switch **„Web-Suche im Chat erlauben“** (standardmäßig aus) mit einem kurzen Hinweis auf Anbieter-Abwicklung, mögliche geringe Zusatzkosten und dem Restrisiko privater Angaben im Suchbegriff.

### 5. Müllkalender-Alltagsfluss (Realität in Deutschland)
In `resources/prompts/chief-of-staff.md` werden zwei klare Fälle abgebildet:
1. **Direkter `.ics`-Link gefunden** (z. B. Schulferien oder Gemeinde mit direktem `.ics`): `web_suchen` → `kalender_abo_vorschlagen` (mit Vorschau) → 1 Klick „Bestätigen“.
2. **Interaktives Gemeindeportal (Straße + Hausnummer im Browser nötig):** `kalender_abo_vorschlagen` meldet „HTML statt `.ics`“ (oder Suche liefert die Portalseite) → die KI gibt den offiziellen Link mit einer 2-Zeilen-Anleitung aus (*„Wählen Sie dort Ihre Straße aus und kopieren Sie den `.ics`-Link einfach hier in den Chat – ich richte das Abo dann sofort für Sie ein.“*).

## Risks / Trade-offs

- **[Anbieter-Zusatzkosten für Web-Suche (z. B. Anthropic ~$0,01/Suche)]** → Standardmäßig aus, expliziter Hinweis direkt am Schalter und hartes Limit von max. 3 Suchen pro Chat-Zug.
- **[Prompt-Injection über Web-Suchergebnisse]** → Jede Web-Suche setzt `externalRead = true` (Auto-Approve aus), jede Konfigurations- und Feed-Änderung erfordert ohnehin `forceAsk: true`, und unverifizierte URLs werden nie vor Bestätigung abgerufen.
- **[Private Daten im Suchbegriff]** → Nicht technisch ausschließbar, weil das Haupt-Modell den Begriff formuliert. Gemildert durch Prompt-Regel, Sperre nach externem Inhalt im Zug und 120-Zeichen-Limit; offen dokumentiert in der Datenschutzerklärung.
- **[Unterschiedliches Verhalten der Web-Search-Tool-Versionen je Provider/Modell]** → `src/main/ai/web-search.ts` kapselt die Provider-Unterschiede an einer einzigen Stelle; ein Fehler oder ein nicht unterstütztes Modell liefert eine verständliche Tool-Antwort statt den Chat abzubrechen.
- **[ChatGPT-Abo erlaubt evtl. kein `web_search` auf der `/v1/responses`-Route]** → Vor Umsetzung einmal im Spike prüfen (analog zu `chatgpt-anmeldung`); falls nicht unterstützt, meldet `web_suchen` sauber, dass das ChatGPT-Abo keine Web-Suche anbietet und der Nutzer Links direkt einfügen kann.

## Migration Plan

Keine Datenbank-Migration nötig: `webSearchEnabled` ist ein neues boolesches Feld in `DEFAULT_SETTINGS` (`false`) und wird über `settings` (SQLite Key-Value-JSON) gespeichert. Bestehende Installationen starten unverändert ohne Web-Suche.
