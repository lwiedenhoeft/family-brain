# Proposal

## Why

Für Familien ist der Zugriff vom Smartphone über ihre gewohnte KI-App (Claude, ChatGPT/OpenAI oder Gemini) und Notion ein zentraler Kauf- und Nutzungsgrund – denn der Alltag findet unterwegs statt, während der Familienrechner oft aus ist. Der bestehende Pilot (`mobiler-familienzugriff`) löst den technischen Abgleich sauber, versteckt die Einrichtung aber tief in den Einstellungen hinter einer Text-Checkliste und einem zugeklappten `<details>`-Block ohne App-Wahl, ohne Gemini-Einordnung, ohne QR-Codes, ohne fertige Handy-Anweisung und ohne Funktionsprüfung. Nicht-technische Eltern brechen genau an diesem Übergang vom PC zum Smartphone ab.

Meilenstein: **Pilot / v1.1** – unmittelbar aufbauend auf `mobiler-familienzugriff` und `designsystem`, damit die mobile Nutzung für Familien so mühelos einzurichten ist wie eine Consumer-App.

## What Changes

- **Geführter 4-Schritte-Assistent „Auf dem Handy nutzen“ (im Onboarding optional + jederzeit in den Einstellungen + dezenter Hinweis unter „Aufgaben“):**
  1. **Handy-App wählen & Einverständnis:** Ruhige Auswahlkarten für **Claude** (*Empfohlen* – Aufgaben lesen/schreiben + Kalender direkt über Connectoren), **ChatGPT (OpenAI)** (*Verfügbar* – Connectoren + ehrlicher Hinweis zu möglichen Schreibgrenzen je Abo) und **Gemini (Google)** (*Ehrlicher Weg* – Google Kalender direkt in Gemini; Aufgaben über die kostenlose Notion-App mit Direkt-Shortcut oder ergänzend über ein kostenloses Claude-Konto, da die reguläre Gemini-App keinen eingebauten Notion-Connector besitzt). Darunter der verbindliche Datenschutz- und Opt-in-Hinweis (`MOBILE_CONSENT`).
  2. **Notion mit einem Klick verbinden:** Startet den bestehenden PKCE-Loopback-Login, bietet bei Bedarf einen direkten Link zum kostenlosen Notion-Konto („Noch kein Notion-Konto? In 1 Minute anlegen“), zeigt den Fortschritt bis zur fertigen Datenbank „Family Brain – Aufgaben“ und speichert deren direkte Notion-Seiten-URL aus der MCP-Antwort.
  3. **Handy verbinden – genau für die gewählte App:** Zeigt ausschließlich die 2–3 konkreten Schritte für die gewählte App (Claude, ChatGPT oder Gemini), ergänzt durch:
     - **Lokal erzeugte SVG-QR-Codes** (keine externen Dienste): einmal zum direkten Öffnen der App-/Connector-Einstellungen bzw. der Notion-Datenbank auf dem Smartphone.
     - **1-Klick „Fertige Anweisung kopieren“:** Ein personalisierter Kurztext mit dem exakten Datenbanknamen (`Family Brain – Aufgaben`), den echten Elternnamen (`Elternteil A`, `Elternteil B`, `Gemeinsam`) und der Sicherheitsregel („vor jeder Änderung fragen“), fertig zum Einfügen als Claude-/ChatGPT-Projekt-Anweisung oder ersten Test-Chat.
     - **Zweites Elternteil einladen in 2 Klicks:** Button „Datenbank in Notion zum Teilen öffnen“ (öffnet direkt die konkrete Datenbank-URL) mit kurzer Ein-Satz-Anleitung.
  4. **Live-Funktionsprüfung („Klappt es?“):** Schlägt einen konkreten Ein-Satz-Test fürs Handy vor und bietet „Jetzt prüfen“ (löst `mobile:syncNow` aus und bestätigt sichtbar mit grünem Häkchen, sobald eine Testaufgabe aus Notion angekommen ist – oder jederzeit mit „Später testen / Fertig“ abschließbar).
- **Sichtbarkeit & Fortschritt ohne Druck:**
  - Neuer optionaler Schritt **„Auf dem Handy“** im Ersteinrichtungs-Assistenten (`onboarding.tsx`, mit „Später“ überspringbar – mobiler Zugriff bleibt strikt Opt-in und standardmäßig aus).
  - Ruhiger, wegklickbarer Einzeiler unter „Aufgaben“, solange mobiler Zugriff aus ist (*„Aufgaben auch unterwegs auf dem Handy nutzen? Einrichten →“*).
  - In den Einstellungen („Kalender & Mobil“): kleine 3-Punkte-Statusleiste (*Notion verbunden · 1. Handy geprüft · 2. Elternteil geteilt*) + Button **„Einrichtungs-Hilfe erneut öffnen“** (z. B. für das zweite Handy oder einen App-Wechsel).

Nicht im Scope:
- Eine eigene native iOS-/Android-App von Family Brain.
- Ein eigener Cloud-Server oder ein eigener Connector-Dienst (die Architektur aus `mobiler-familienzugriff` bleibt unverändert).
- Umgehung fehlender Plattform-Connectoren (z. B. kein Zapier-/Make-/Webhook-Bastelzwang für die Consumer-Gemini-App).
- Synchronisation von Notizen, Uploads oder Briefings nach Notion (weiterhin ausschließlich die definierten Aufgabenfelder).

## Capabilities

### New Capabilities
- `mobile-setup-wizard`: Geführter 4-Schritte-Assistent für die mobile Nutzung über Claude, ChatGPT/OpenAI oder Gemini und Notion – mit App-Auswahl, 1-Klick-Notion-Login, lokal erzeugten QR-Codes, personalisierter kopierbarer Handy-Anweisung, direktem Teilen-Link für das zweite Elternteil und Live-Verbindungstest.

### Modified Capabilities
- `onboarding`: Ergänzt den optionalen, mit „Später“ überspringbaren Schritt „Auf dem Handy“ zwischen „Google-Kalender“ und „Fehlerberichte“ unter Wahrung der Opt-in-Invariante.
- `app-settings`: Speichert die gewählte Handy-App-Präferenz sowie den optionalen Einrichtungs-Fortschritt (Handy geprüft, zweites Elternteil geteilt) und bietet jederzeit erneuten Zugriff auf den Einrichtungs-Assistenten.

## Impact

- **Main-Prozess & Notion-Adapter:** `src/main/notion/mcp-table.ts` liest zusätzlich die ohnehin gelieferte Datenbank-URL (`<database url="https://app.notion.com/p/...">`) aus `createDatabase` / `fetchDataSource` aus und validiert strikt auf erlaubte Notion-Hosts (`app.notion.com`, `www.notion.so`); neuer IPC-Kanal `mobile:openDatabase` (öffnet nur diese geprüfte Notion-URL im Standard-Browser) sowie `mobile:verifyTest` (bzw. Nutzung von `mobile:syncNow` mit Erkennung neu eingetroffener Notion-Zeilen).
- **Shared / Einstellungen:** Nicht-geheime Felder in `src/shared/settings.ts` (`notionDatabaseUrl: string | null`, `mobileGuide: { app: 'claude' | 'chatgpt' | 'gemini'; partnerShared: boolean; tested: boolean; dismissedHint: boolean }`) – keine DB-Migration nötig.
- **Renderer (Designsystem-konform):** Neue wiederverwendbare Komponente `MobileSetupWizard` (eingebettet in `onboarding.tsx` und als Dialog/Bereich in `mobile-access.tsx`), lokaler SVG-QR-Code-Generator (100 % offline, CSP-konform), dezenter Einzeiler in `tasks-page.tsx`.
- **Dokumentation & Datenschutz:** `docs/mobiler-zugriff.md` an alle drei Apps (Claude, ChatGPT, Gemini) angleichen; `site/datenschutz.html` Abschnitt 5 kurz um den Hinweis zu Gemini (Kalender direkt über Google, Aufgaben über Notion-App/Claude) präzisieren – **kein neuer Datenfluss** außerhalb der bestehenden Notion-/Google-Verbindungen.
