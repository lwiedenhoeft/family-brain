# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Zielsetzung. Der technische Unterbau für den mobilen Zugriff ist in `openspec/changes/mobiler-familienzugriff/` umgesetzt: `src/main/notion/auth.ts` (PKCE-OAuth gegen `mcp.notion.com`), `src/main/notion/mcp-table.ts` (Datenbank-Anlage und Drei-Wege-Abgleich), `src/main/notion/index.ts` (`setup`, `syncNow`, `repair`, `stop`, `status`) und `src/renderer/src/features/mobile-access.tsx`.

Aufgezeichnete Notion-MCP-Antworten (`src/main/notion/fixtures/notion-mcp.json`) zeigen, dass sowohl `createDatabase` als auch `fetchDataSource` die direkte Web-URL der Datenbank als `<database url="https://app.notion.com/p/...">` mitliefern. Bisher wird diese URL verworfen und nur `collection://<uuid>` (`notionDataSource`) gespeichert.

Die Oberfläche folgt dem archivierten Designsystem (`openspec/specs/design-system/spec.md`): „Warmes Papier & Tannengrün“, `panel`-Karten, `Badge` (`success`, `warning`, `secondary`, `outline`), `AlertDialog` / `ConfirmDialog`, keine nativen Browser-Kontrollen und strikte CSP (`default-src 'self'`, keinerlei externe Bild- oder Skript-Abrufe).

## Goals / Non-Goals

**Goals:**
- Eine nicht-technische Familie kann den mobilen Zugriff in unter 3 Minuten ohne externe Dokumentation einrichten – sowohl direkt im Onboarding als auch später in den Einstellungen.
- Ehrliche, klare Wege für alle drei relevanten Handy-KI-Apps (Claude, ChatGPT/OpenAI, Gemini) ohne technische Sackgassen oder falsche Versprechen.
- Sofortiger Übergang vom PC zum Smartphone per lokal gerendertem SVG-QR-Code und 1-Klick-Anweisung.
- Nachweisbares „Es klappt!“-Erlebnis direkt am Ende des Assistenten.

**Non-Goals:**
- Keine Änderung am Synchronisationsprotokoll, am Drei-Wege-Abgleich oder an den Notion-Spalten.
- Keine eigene mobile App und kein zusätzlicher Cloud-Dienst.
- Keine neuen Datenflüsse außer den in `mobiler-familienzugriff` bereits beschriebenen.

## Decisions

### 1. Ein gemeinsamer, wiederverwendbarer `MobileSetupWizard` für Onboarding & Einstellungen
Statt zwei getrennter Oberflächen bauen wir eine zentrale Komponente `src/renderer/src/features/mobile-setup-wizard.tsx` mit zwei Einbettungsmodi:
- **`embedded` (im Schritt „Auf dem Handy“ von `onboarding.tsx`):** Kompakt in der bestehenden `panel`-Karte des Onboardings. Der Nutzer kann sofort „Später“ klicken (Standard bleibt aus) oder Schritt 1–4 direkt durchlaufen.
- **`dialog` / `inline` (in `mobile-access.tsx` unter „Kalender & Mobil“):**
  - Ist mobiler Zugriff **aus**, führt der Abschnitt direkt in Schritt 1 & 2 (App wählen + Einverständnis + „Mit Notion verbinden“).
  - Ist mobiler Zugriff **an**, zeigt der Abschnitt kompakt Status, Synchronisations-Hinweise, eine kleine **3-Punkte-Fortschrittskarte** (*Notion verbunden ✓ · Handy geprüft · 2. Elternteil geteilt*) und den Button **„Einrichtungs-Hilfe öffnen“**, der direkt bei Schritt 3 (App-Wahl + Handy-Anleitung + QR-Code + Teilen + Test) einsteigt, ohne Notion neu zu verbinden.
- **Dezenter Einstieg unter „Aufgaben“ (`tasks-page.tsx`):** Nur wenn `mobile.status().state === 'off'` und `!settings.mobileGuide.dismissedHint`: eine einzeilige, unaufdringliche Leiste ganz unten oder oben mit Tannengrün-Akzent: *„Aufgaben auch unterwegs auf dem Handy nutzen?“* → Button **„Einrichten“** (springt in die Einstellungen zur Karte „Kalender & Mobil“) + Schließen-`×`.

### 2. Vier klare Schritte mit minimaler Textlast
1. **Schritt 1 — App wählen & Einverständnis:**
   - Drei klickbare Karten (`role="radiogroup"` im Stil des Designsystems, `border-primary bg-accent/40` wenn aktiv):
     - **Claude** (`Badge variant="success"`: *Empfohlen*) — *„Aufgaben lesen, anlegen & abhaken + Kalender direkt in der Claude-App. Kein API-Key nötig.“*
     - **ChatGPT (OpenAI)** (`Badge variant="secondary"`: *Verfügbar*) — *„Notion- & Google-Kalender-Connectoren in ChatGPT. Hinweis: Je nach Konto kann ChatGPT mobil teils nur lesen – Abhaken klappt dann direkt in der Notion-App.“*
     - **Gemini (Google)** (`Badge variant="outline"`: *Kalender + Notion-App*) — *„Termine direkt in Gemini über Google Kalender. Da Gemini noch keinen eingebauten Notion-Connector hat, öffnen Sie Aufgaben unterwegs per Direkt-Link in der kostenlosen Notion-App (oder ergänzend in Claude).“*
   - Darunter ein sauber umrahmter Einverständnis-Block (`MOBILE_CONSENT` + Checkbox „Ich habe das gelesen und bin einverstanden“).
2. **Schritt 2 — Notion verbinden:**
   - Primärbutton **„Mit Notion verbinden“** (gesperrt ohne Checkbox; ruft `mobile:setup()` auf).
   - Daneben ein unaufdringlicher Link **„Noch kein Notion-Konto? Kostenlos anlegen“** (öffnet `https://www.notion.so/signup` im Standard-Browser).
   - Klarer Rückmelde-Zustand während des Browser-Logins (*„Im Browser anmelden und ‚Family Brain‘ freigeben …“*) und danach (*„Verbunden! Datenbank ‚Family Brain – Aufgaben‘ ist bereit.“*).
3. **Schritt 3 — Handy verbinden (genau für die gewählte App):**
   - Oben kleiner App-Umschalter (`Claude` | `ChatGPT` | `Gemini`), damit Eltern mit unterschiedlichen Handy-Apps blitzschnell wechseln können.
   - **Linke Spalte (nummerierte 2–3 Schritte, maximal je 2 Zeilen):**
     - *Claude:* (1) Claude-App öffnen → *Einstellungen → Connectoren* → **Notion** und **Google Calendar** verbinden. (2) Personalisierte Anweisung kopieren (z. B. als neues Claude-Projekt „Familie“). (3) Schreibzugriffe immer einzeln bestätigen, nicht auf „Immer erlauben“ stellen.
     - *ChatGPT:* (1) ChatGPT-App öffnen → *Einstellungen → Apps & Connectoren* → **Notion** und **Google Calendar** verbinden. (2) Personalisierte Anweisung kopieren (als Projekt oder erste Nachricht). (3) Falls Schreibzugriff im eigenen Konto fehlt: Aufgaben per QR-Code direkt in der Notion-App abhaken.
     - *Gemini:* (1) In der Gemini-App unter *Erweiterungen* **Google Workspace** einschalten (für Termine). (2) Für Aufgaben den QR-Code rechts scannen → öffnet „Family Brain – Aufgaben“ in der kostenlosen Notion-App (als Startbildschirm-Verknüpfung speichern). (3) Optional: kostenloses Claude-Konto nur fürs Handy nutzen, um Aufgaben per Sprache/Chat zu ändern.
   - **Rechte Spalte (Sofort-Werkzeuge):**
     - **Lokal gerenderter SVG-QR-Code** (mit Beschriftung: bei Claude/ChatGPT Link zur Connector-Übersicht bzw. umschaltbar auf die direkte Notion-Datenbank-URL; bei Gemini direkt die Notion-Datenbank-URL).
     - **1-Klick-Box „Fertige Anweisung für Ihr Handy“** (bei Claude/ChatGPT): zeigt den generierten Kurztext mit den echten Elternnamen aus `settings.profiles` und Button **„Anweisung kopieren“** (Feedback: „Kopiert“).
   - **Unterer Block „Zweites Elternteil einladen“:**
     - Button **„Datenbank in Notion zum Teilen öffnen“** (nur aktiv, wenn geprüfte `notionDatabaseUrl` vorliegt; ruft `mobile:openDatabase()` auf) + 1 Satz (*„In Notion oben rechts auf ‚Teilen‘ klicken und [Elternteil B] mit ‚Kann bearbeiten‘ einladen.“*) + Checkbox **„Erledigt“** (`partnerShared`).
4. **Schritt 4 — Kurz prüfen („Klappt es?“):**
   - Konkrete Beispiel-Aufgabe zum Ausprobieren: *„Legen Sie auf dem Handy eine Aufgabe an, z. B. ‚Test vom Handy‘ in ‚Family Brain – Aufgaben‘.“*
   - Button **„Jetzt prüfen“**: merkt sich vorab die bekannten `external`-Aufgaben-IDs (oder vergleicht den Sync-Stand), ruft `mobile:syncNow()` auf und prüft, ob eine neue Aufgabe aus Notion eingetroffen ist.
   - Bei Treffer: `Badge variant="success"` *„Angekommen: ‚<Titel>‘ – Ihr Handy ist verbunden!“* + setzt `mobileGuide.tested = true` (mit optionalem Ein-Klick-Button „Testaufgabe wieder löschen“, damit die echte Aufgabenliste sauber bleibt!).
   - Wenn noch nichts da ist: freundlicher Hinweis *„Noch keine neue Aufgabe aus Notion gesehen. Falls Sie gerade erst gespeichert haben, warten Sie 5 Sekunden und klicken erneut.“*
   - Immer verfügbar: **„Fertig“** / **„Später testen“** (niemand wird blockiert).

### 3. Lokaler SVG-QR-Code ohne externe Anfragen
Ein QR-Code darf gemäß CSP (`default-src 'self'`) und Datenschutz niemals über eine externe URL (`api.qrserver.com` o. ä.) geladen werden.
- **Lösung:** Schlanke, lokal gebündelte QR-Encoder-Bibliothek ohne Netzwerk-Code (z. B. `qrcode` oder `uqr`, die eine reine 2D-Boolean-Matrix liefert), gerendert als reines React-`<svg>` mit hohem Kontrast (`#1f2421` auf `#ffffff` – auch im Dunkelmodus auf weißer Quiet-Zone, damit jede Handykamera den Code zuverlässig erkennt!).
- *Alternative erwogen:* Keine QR-Codes, nur klickbare Links. Verworfen: Family Brain läuft auf dem PC, die KI-App aber auf dem Smartphone – ein QR-Code beseitigt das fehleranfällige Abtippen von URLs komplett.

### 4. Sichere Erfassung und Validierung der Notion-Datenbank-URL
- `src/main/notion/mcp-table.ts` extrahiert zusätzlich `parseDatabaseUrl(text)` aus `<database url="https://...">` und gibt sie beim Anlegen/Abrufen zurück.
- **Strenge Validierung (`isAllowedNotionUrl`):** Nur `https:` und Host exakt `app.notion.com` oder `www.notion.so` (oder `notion.so`), keine eingebetteten Zugangsdaten, kein Query-Müll mit fremder Weiterleitung.
- Gespeichert im bestehenden Einstellungs-Store unter `notionDatabaseUrl: string | null` (genau wie `notionDataSource` nur vom Main-Prozess schreibbar; `settings:update` streicht es).
- Beim Beenden des mobilen Zugriffs (`reset`) wird `notionDatabaseUrl` zusammen mit `notionDataSource` wieder auf `null` gesetzt.
- **Positivliste für alle externen Links im Assistenten (`mobile:openLink` / `mobile:openDatabase`):** Nur feste bekannte URLs (`https://www.notion.so/signup`, `https://claude.ai/settings/connectors`, `https://chatgpt.com/#settings/Connectors`, `https://gemini.google.com/extensions`) sowie die validierte `notionDatabaseUrl`. Der Renderer übergibt nur einen symbolischen Schlüssel (`'notion-signup' | 'claude' | 'chatgpt' | 'gemini' | 'database'`), niemals eine freie URL!

### 5. Einstellungs-Persistenz ohne DB-Migration
In `src/shared/settings.ts` (gespeichert als JSON-Key-Value in SQLite):
- `notionDatabaseUrl: string | null` (Standard `null`, nur Main-Prozess)
- `mobileGuide: { app: 'claude' | 'chatgpt' | 'gemini'; partnerShared: boolean; tested: boolean; dismissedHint: boolean }` (Standard `{ app: 'claude', partnerShared: false, tested: false, dismissedHint: false }`)
- Strikt validiert im bestehenden `settings:update`-Schema (`src/main/index.ts`, eingeführt in PR #41!).

## Risks / Trade-offs

- **[Anbieter ändern ihre Einstellungs-URLs (z. B. Claude/ChatGPT Connectors-Pfad)]** → Neben dem direkten Link/QR-Code nennt jeder Schritt immer den menschenlesbaren Menüpfad (*„Einstellungen → Connectoren“*), sodass die Anleitung auch bei URL-Änderungen funktioniert.
- **[Bestehende Pilot-Installationen haben bereits `notionDataSource`, aber noch kein `notionDatabaseUrl`]** → Beim nächsten `fetchDataSource` (ohnehin bei jedem Sync zur Schema-Prüfung aufgerufen!) füllt `mcp-table.ts` `notionDatabaseUrl` automatisch nach – kein erneutes Einrichten nötig.
- **[Nutzer legt beim Live-Test eine Testaufgabe an, die danach in der echten Liste stört]** → Nach erfolgreichem Live-Test bietet die Erfolgsmeldung einen direkten Button „Testaufgabe wieder löschen“, der `tasks:delete` aufruft.
- **[QR-Code im Dunkelmodus schwer scanbar]** → Der QR-Code erhält immer eine feste weiße Ruhezone (`bg-white p-3 rounded-xl`) mit dunklen Modulen (`#1f2421`), unabhängig vom gewählten App-Theme.

## Migration Plan

1. Keine SQLite-Schema-Migration nötig (`settings` ist Key-Value-JSON mit `DEFAULT_SETTINGS`-Fallback).
2. Bestehende Installationen mit aktivem mobilem Zugriff erhalten `notionDatabaseUrl` automatisch beim nächsten Sync-Lauf und können sofort „Einrichtungs-Hilfe öffnen“ nutzen.
3. Neue Installationen sehen den optionalen Schritt „Auf dem Handy“ im Onboarding (standardmäßig überspringbar mit „Später“).
