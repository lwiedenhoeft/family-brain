# Tasks

## 1. Projektgerüst

- [x] 1.1 electron-vite React-TS-Template im Repo-Root anlegen (bestehende Dateien wie README, LICENSE, AGENTS.md bleiben erhalten), `.nvmrc` mit 22 und `engines` in `package.json` setzen; verifiziert durch `npm install` und `npm run dev` öffnet ein Fenster
- [x] 1.2 Template-Beispielinhalte entfernen, App-Name „Family Brain“ und Fenstertitel setzen; verifiziert durch `npm run typecheck` und `npm run build` ohne Fehler
- [x] 1.3 better-sqlite3, drizzle-orm, drizzle-kit installieren; verifiziert durch Laden des Moduls unter Node und unter Electron (N-API-Prebuild, ein Binary für beide)
- [x] 1.4 Vitest einrichten, ein Platzhalter-Test lädt better-sqlite3; verifiziert durch `npm test` grün

## 2. Sicherheitsgrenzen (app-security)

- [ ] 2.1 Fenster-`webPreferences` härten (sandbox, contextIsolation, kein nodeIntegration) und Berechtigungsanfragen pauschal ablehnen; verifiziert durch Start der App ohne Fehler in der Konsole
- [ ] 2.2 Reine Funktion für erlaubte externe URLs (nur `https:`) plus `setWindowOpenHandler`/`will-navigate`/`will-redirect`; verifiziert durch Unit-Tests für https, http, `file:`, `javascript:` und App-Herkunft
- [ ] 2.3 CSP-`<meta>` in `index.html` gemäß design.md; verifiziert durch `npm run dev` ohne CSP-Verstöße in der DevTools-Konsole und `npm run build` + Start der gebauten App
- [ ] 2.4 Typisierter IPC-Vertrag `src/shared/ipc.ts`, Preload-Bridge und `handle()`-Wrapper mit Absenderprüfung als reine Funktion; verifiziert durch Unit-Tests (eigenes Hauptfenster erlaubt, fremde Herkunft/Subframe abgelehnt) und einen `app:version`-Kanal, den die Oberfläche anzeigt

## 3. Start, Einzelinstanz, Log (app-shell)

- [ ] 3.1 Einzelinstanz-Lock mit Fokussieren des bestehenden Fensters; verifiziert manuell: zweiter Start beendet sich, erstes Fenster kommt nach vorn
- [ ] 3.2 Einfacher Datei-Logger `<userData>/logs/main.log`; verifiziert durch Log-Einträge nach einem Start
- [ ] 3.3 Startablauf in fester Reihenfolge (Lock → Log → DB → IPC → Fenster) mit deutschem Fehlerdialog bei Startfehler; verifiziert manuell mit absichtlich defekter Migration: Dialog erscheint, Details im Log

## 4. Lokale Datenbank (local-database)

- [ ] 4.1 DB-Modul: Datei in `userData`, WAL, Fremdschlüssel; Drizzle-Schema mit Tabelle `secrets`; erste Migration mit `drizzle-kit generate`; Migrationen als `extraResources` konfigurieren; verifiziert durch Unit-Test: neue DB enthält Tabelle `secrets`
- [ ] 4.2 Migrations-Runner: ausstehende Migrationen ermitteln, Sicherung per `db.backup()` nur bei bestehender DB mit ausstehender Migration, Aufräumen auf die neuesten 5; verifiziert durch Unit-Tests für: erste Installation (keine Sicherung), aktuelles Schema (keine Sicherung), neue Migration (Sicherung + Daten erhalten), 6 Sicherungen → 5
- [ ] 4.3 Rollback bei fehlgeschlagener Migration; verifiziert durch Unit-Test mit absichtlich fehlerhafter Migration: Schema und Daten unverändert, Fehler enthält Sicherungspfad

## 5. Geheimnis-Speicher (secret-storage)

- [ ] 5.1 Main-Modul `secrets` mit `set`/`get`/`has`/`delete` über `safeStorage` und Tabelle `secrets`; Verfügbarkeit schließt Backend `basic_text` aus; verifiziert durch Unit-Tests mit gemocktem `safeStorage` (Roundtrip, Löschen, `basic_text` verweigert, Klartext nicht in DB-Datei)
- [ ] 5.2 IPC-Kanäle `secrets:set`, `secrets:has`, `secrets:delete` (kein `get`); verifiziert durch Typecheck und Unit-Test, dass der Vertrag keinen Lese-Kanal enthält

## 6. Oberfläche (app-shell)

- [ ] 6.1 Tailwind CSS v4 und shadcn/ui einrichten; verifiziert durch einen gestylten shadcn-Button im Build
- [ ] 6.2 Layout mit Seitennavigation (Dashboard, Chat, Wissen, Einstellungen), Startbereich Dashboard, Platzhalter-Inhalte, App-Version in der Fußzeile; verifiziert manuell durch Klicken aller Einträge
- [ ] 6.3 Playwright-E2E-Smoke-Test: Titel, Navigation, `window.require`/`window.process` undefiniert, Bridge exponiert genau die erwarteten Funktionen; verifiziert durch `npm run test:e2e` grün

## 7. CI und Repo-Sicherheit

- [ ] 7.1 `.github/workflows/ci.yml` (Ubuntu + Windows: typecheck, test, build; E2E auf Ubuntu mit xvfb), Actions auf SHA gepinnt; verifiziert durch grünen Lauf auf GitHub
- [ ] 7.2 `.github/dependabot.yml` (npm + github-actions, wöchentlich, gruppiert); verifiziert durch Dependabot-Tab ohne Konfigurationsfehler
- [ ] 7.3 `.github/workflows/codeql.yml` für `javascript-typescript`; verifiziert durch grünen CodeQL-Lauf
- [ ] 7.4 Ruleset `protect-main` um Pflicht-Statuschecks (CI) erweitern; verifiziert per `gh api repos/<owner>/family-brain/rulesets`

## 8. Abschluss

- [ ] 8.1 `AGENTS.md` um Befehle ergänzen (dev, typecheck, test, test:e2e, build) und README-Status aktualisieren; verifiziert durch Ausführen jedes dokumentierten Befehls
- [ ] 8.2 Alle Spec-Szenarien gegen Tests bzw. manuelle Prüfung abgleichen; verifiziert durch `openspec validate app-geruest --strict` und eine abgehakte Liste in der PR-Beschreibung

## Workflow follow-up

- Change nach Review archivieren (`/opsx:archive`), damit die Specs nach `openspec/specs/` wandern.
