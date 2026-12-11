# Tasks

## 1. Notion-Datenbank-URL & Einstellungen (Main & Shared)

- [x] 1.1 `notionDatabaseUrl` (nur Main-Prozess) und `mobileGuide` (`app`, `partnerShared`, `tested`, `dismissedHint`) in `src/shared/settings.ts` ergänzen und im strengen `settings:update`-Schema (`src/main/index.ts`) validieren; Unit-Tests für Validierung und Ablehnung von renderer-seitigem `notionDatabaseUrl`.
- [x] 1.2 `parseDatabaseUrl` und strikte Host-Prüfung (`app.notion.com`, `www.notion.so`, `notion.so`) in `src/main/notion/mcp-table.ts` ergänzen; URL beim Anlegen und beim Abrufen (`fetchDataSource`, automatisches Backfill bestehender Installationen) speichern und beim Beenden (`reset`) löschen. Unit-Tests gegen `notion-mcp.json` sowie Ablehnung fremder Domains.
- [x] 1.3 IPC-Kanal `mobile:openLink` (nimmt ausschließlich symbolische Schlüssel `'notion-signup' | 'claude' | 'chatgpt' | 'gemini' | 'database'`, nie freie URLs) in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` und E2E-Bridge-Test registrieren.
- [x] 1.4 Hilfsfunktion für die personalisierte Handy-Anweisung (`buildMobilePrompt(profiles)`) in `src/shared/mobile.ts` (enthält `Family Brain – Aufgaben`, echte Elternnamen, „Gemeinsam“ und Bestätigungsregel) + Unit-Test.

## 2. Lokaler SVG-QR-Code & Geführter 4-Schritte-Assistent

- [x] 2.1 Schlanke lokale QR-Matrix-Bibliothek (ohne Netzwerkzugriff) einbinden und `QrCode`-SVG-Komponente mit fester weißer Quiet-Zone (Light- und Dark-Mode-sicher) bauen; Unit-Test für deterministische SVG-Ausgabe.
- [x] 2.2 `src/renderer/src/features/mobile-setup-wizard.tsx` umsetzen:
  - Schritt 1: App-Auswahlkarten (Claude empfohlen, ChatGPT, Gemini mit ehrlicher Einordnung) + `MOBILE_CONSENT` + Einverständnis-Checkbox.
  - Schritt 2: 1-Klick-Notion-Verbindung + Link „Kostenloses Notion-Konto anlegen“ + Fortschritts-/Erfolgsanzeige.
  - Schritt 3: App-spezifische 2–3 Schritte (umschaltbar), lokaler QR-Code, 1-Klick „Anweisung kopieren“ (Claude/ChatGPT), Button „Datenbank in Notion zum Teilen öffnen“ + Checkbox für das zweite Elternteil.
  - Schritt 4: Live-Test („Jetzt prüfen“ über `mobile:syncNow`, erkennt neu angekommene externe Aufgaben, bietet „Testaufgabe wieder löschen“, jederzeit mit „Fertig“ überspringbar).

## 3. Integration in Onboarding, Einstellungen & Aufgaben

- [x] 3.1 Optionalen Schritt „Auf dem Handy“ zwischen „Google-Kalender“ und „Fehlerberichte“ in `src/renderer/src/features/onboarding.tsx` einbauen (mit „Später“ überspringbar; mobiler Zugriff bleibt aus, wenn übersprungen).
- [x] 3.2 `src/renderer/src/features/mobile-access.tsx` auf den geführten Assistenten umstellen: bei aktivem Zustand kompakte 3-Punkte-Fortschrittskarte + „Einrichtungs-Hilfe öffnen“ (springt direkt zu Schritt 3 ohne Neu-Anmeldung).
- [ ] 3.3 Ruhigen, dauerhaft ausblendbaren Hinweis in `src/renderer/src/features/tasks-page.tsx` ergänzen, solange mobiler Zugriff aus ist (`dismissedHint`).

## 4. Dokumentation, Datenschutz & Abschlussprüfung

- [ ] 4.1 `docs/mobiler-zugriff.md` um Claude, ChatGPT und Gemini (ehrlicher Weg über Google Calendar + Notion-App/Claude) sowie die personalisierte Projekt-Anweisung aktualisieren; `site/datenschutz.html` Abschnitt 5 kurz präzisieren.
- [ ] 4.2 E2E-Tests (`e2e/mobile.spec.ts` und Onboarding-Test) für den optionalen Onboarding-Schritt, App-Umschaltung (Claude/ChatGPT/Gemini), lokalen QR-Code, Kopieren der personalisierten Anweisung, Live-Test mit Fake-Notion und Hinweis-Ausblenden unter „Aufgaben“; `npm run typecheck`, `npm test`, `npm run test:e2e`.
