# Tasks

## 1. Wiederverwendbare Einkaufs- und Packlisten

- [ ] 1.1 Drizzle-Schema (`checklists`, `checklist_items`) und Migration anlegen; `src/main/checklists/index.ts` mit Standard-Einkaufsliste, CRUD, `reset` (Packliste), `clearChecked` (Einkaufsliste) und Unit-Tests.
- [ ] 1.2 IPC-Kanäle `checklists:*` in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` und E2E-Bridge-Test registrieren.
- [ ] 1.3 Chat-Integration: lesendes Tool `listen_auflisten` (markiert `externalRead = true`, falls ein externer Eintrag enthalten ist) und Vorschlagstool `listen_eintrag_vorschlagen` (`checklist.add` in `src/main/chat/actions.ts` mit `decideApproval`); Unit-Tests für Freigabe- und Auto-Approve-Regeln.
- [ ] 1.4 Optionaler Notion-Einkaufslisten-Abgleich (`notionSyncShopping` in `src/shared/settings.ts`, Standard `false`), Toggle in der Einstellungskarte „Kalender & Mobil“ und Ergänzung in `site/datenschutz.html`.

## 2. Aufgaben-Spiegel & Tab-Gliederung im Bereich „Aufgaben“

- [ ] 2.1 Aggregationsfunktion `stats(days = 30)` in `src/main/tasks/index.ts` (erledigte und offene Aufgaben/Routinen je Profil `a`/`b`/`shared`), IPC-Kanal `tasks:stats`, lesendes Chat-Tool `aufgaben_statistik` und Unit-Tests.
- [ ] 2.2 `tabs.tsx` (`shadcn/ui` Radix) einbinden und `src/renderer/src/features/tasks-page.tsx` in die drei ruhigen Reiter `Aufgaben`, `Listen` (`ChecklistPanel`) und `Spiegel` (`TaskBalanceView`) gliedern.

## 3. Ein-Klick-Betreuungsblatt (Babysitter & Großeltern)

- [ ] 3.1 `src/main/handout/index.ts`: sicherer Markdown-zu-HTML-Renderer mit striktem Escaping, Druck-CSS („Warmes Papier & Tannengrün“, A4), PDF-Export (`printToPDF`) und Druck über gehärtetes, verstecktes `BrowserWindow`; Unit-Tests inkl. XSS-/HTML-Injection-Nachweis.
- [ ] 3.2 IPC-Kanäle `handout:exportPdf` (mit nativem Speichern-Dialog) und `handout:print` registrieren.
- [ ] 3.3 `HandoutDialog` in `src/renderer/src/features/knowledge.tsx` (Auswahl von Familienkompass-Abschnitten, Zusatz-Notizen, 0–3 Kalendertagen + Live-Vorschau + Druck/PDF-Buttons).

## 4. Tafel-Modus (Ambient-Küchenansicht)

- [ ] 4.1 IPC-Kanal `window:setFullscreen` (optional, sicher gegen ungültige Sender) und `AmbientBoard`-Komponente mit großer Typografie (`tabular-nums`), 2-Spalten-Layout (7-Tage-Kalender, Überfällig/Heute, aktives Briefing) und 60-s-Auto-Refresh.
- [ ] 4.2 Einstieg über Kopfzeilen-Button + `F11` und Ausstieg über `Esc` / Schließen-Button in `src/renderer/src/App.tsx` integrieren.

## 5. E2E-Tests & Abschlussprüfung

- [ ] 5.1 E2E-Tests (`e2e/`) für Einkaufs-/Packliste inkl. Zurücksetzen, Aufgaben-Spiegel, Betreuungsblatt-Vorschau und Tafel-Modus (`Esc`-Ausstieg); `npm run typecheck`, `npm test`, `npm run test:e2e`.
