# Design

## Context

Das Repo enthält bisher nur Planung (Projektbeschreibung, OpenSpec, `AGENTS.md`). Es gibt keinen Code. Motivation und Scope: siehe `proposal.md`; Verhalten: siehe `specs/`.

Rahmenbedingungen aus der Projektbeschreibung: Electron + Vite + React + TypeScript, SQLite über Drizzle + better-sqlite3, Windows und Linux, npm, Node 22 lokal.

## Goals / Non-Goals

**Goals:**
- Ein Gerüst, das alle späteren Changes ohne Umbau erweitern: ein typisierter IPC-Vertrag, eine einzige DB-Verbindung im Main-Prozess, ein Geheimnis-Speicher.
- Sicherheitsgrenzen sind ab dem ersten Commit aktiv, nicht nachgerüstet.
- CI prüft vom ersten Commit an Typecheck, Tests und Build auf Windows und Linux.

**Non-Goals:**
- Installer, Code-Signing, Auto-Update (M3).
- Log-Rotation und „Log kopieren“-Button (M3); hier nur eine einfache Log-Datei.
- Router-Bibliothek: vier Bereiche brauchen nur einen State-Wert.

## Decisions

### Projektgerüst: electron-vite
`npm create @quick-start/electron` mit React-TS-Template liefert Main/Preload/Renderer-Aufteilung, Vite-Builds für alle drei und electron-builder-Konfiguration. Alternative Electron Forge: mehr Konfiguration, Vite-Integration weniger ausgereift. Die vom Template gepinnten Versionen (TypeScript, Vite) bleiben; Updates kommen über Dependabot, damit kein Major-Sprung (z. B. TypeScript 7) das Gerüst blockiert.

### Natives Modul better-sqlite3 in Tests
better-sqlite3 ab Version 13 liefert N-API-Prebuilds: dasselbe Binary lädt unter Node (Tests) und Electron (App), ohne Neukompilieren. Vitest läuft daher normal unter Node. (Ursprünglich geplant: Tests über `ELECTRON_RUN_AS_NODE`; durch die Prebuilds unnötig.) Alternative `node:sqlite`: Drizzle-Unterstützung und Verfügbarkeit in Electron nicht gesichert.

### Datenbank: eine Verbindung im Main-Prozess
- Datei: `<userData>/family-brain.db`, WAL-Modus, Fremdschlüssel an.
- Migrationen: `drizzle-kit generate` erzeugt SQL-Dateien in `drizzle/`; diese werden als `extraResources` mitgeliefert. Beim Start: ausstehende Migrationen ermitteln (Journal vs. Tabelle `__drizzle_migrations`); nur wenn welche ausstehen **und** die DB schon existierte → Sicherung → `migrate()`.
- Sicherung über die Online-Backup-API von better-sqlite3 (`db.backup()`), nicht per Dateikopie: im WAL-Modus kann die Hauptdatei allein unvollständig sein.
- Der Drizzle-Migrator von better-sqlite3 führt alle ausstehenden Migrationen in einer Transaktion aus; schlägt eine fehl, wird alles zurückgerollt. Das erfüllt „Datenbank bleibt im vorherigen Zustand“.
- Aufräumen: Sicherungen `backups/pre-migration-<zeitstempel>.db`, die neuesten 5 bleiben.
- Die erste Migration legt nur die Tabelle `secrets` an (siehe unten). Weitere Tabellen bringen spätere Changes.

### Geheimnisse: safeStorage + Tabelle `secrets`
`safeStorage.encryptString()` liefert einen Buffer; dieser wird in `secrets(name TEXT PRIMARY KEY, value BLOB)` gespeichert. Klartext existiert nur im Speicher des Main-Prozesses.
Gotcha Linux: Ohne Schlüsselbund meldet `safeStorage.isEncryptionAvailable()` trotzdem `true`, nutzt aber das Backend `basic_text` (fest eingebautes Passwort, faktisch Klartext). Daher gilt Verschlüsselung nur als verfügbar, wenn `getSelectedStorageBackend()` nicht `basic_text` ist.
Die IPC-Schnittstelle bietet nur `set`, `has` und `delete`. `get` existiert ausschließlich im Main-Prozess.

### IPC: ein typisierter Vertrag
Eine Datei `src/shared/ipc.ts` definiert Kanalnamen und Typen (Anfrage → Antwort). Der Preload exponiert pro Kanal genau eine Funktion über `contextBridge`; der Main-Prozess registriert Handler über einen Wrapper `handle(channel, fn)`, der vor jedem Aufruf den Absender prüft:
- `event.senderFrame` ist der Hauptframe des Hauptfensters, und
- dessen URL hat die App-Herkunft (Dev: Vite-Dev-Server-URL; Produktion: `file://` auf das mitgelieferte `index.html`).
Abgelehnte Aufrufe werfen einen Fehler und werden geloggt. Die Prüfung ist eine reine Funktion und damit unit-testbar.

### Fenster-Härtung
- `webPreferences`: `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webSecurity: true`.
- `will-navigate` und `will-redirect`: alles außer der App-Herkunft blockieren. `setWindowOpenHandler`: immer `deny`; ist die URL `https:`, wird sie per `shell.openExternal` geöffnet. Die URL-Prüfung ist eine reine Funktion (unit-testbar).
- Berechtigungen: `session.setPermissionRequestHandler` und `setPermissionCheckHandler` lehnen alles ab.
- CSP als `<meta>` in `index.html`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. Im Dev-Modus ergänzt Vite die HMR-Verbindung (`ws:`) nur dort. `'unsafe-inline'` bei Styles ist nötig, weil Radix/shadcn Inline-Styles für Positionierung setzen; Skripte bleiben strikt.

### Startablauf
1. `app.requestSingleInstanceLock()`; ohne Lock sofort beenden. `second-instance` holt das Fenster nach vorn.
2. Logger initialisieren (Datei `<userData>/logs/main.log`, append).
3. DB öffnen und migrieren. Fehler → `dialog.showErrorBox` mit deutscher Meldung und Pfad der Sicherung, Details ins Log, `app.exit(1)`.
4. IPC-Handler registrieren, dann Fenster erzeugen. Die Reihenfolge stellt sicher, dass die Oberfläche nie auf eine nicht migrierte DB zugreift.

### Oberfläche
React 19 + Tailwind CSS v4 (`@tailwindcss/vite`) + shadcn/ui (nur die Komponenten, die tatsächlich gebraucht werden). Ein Layout mit Seitennavigation; der aktive Bereich ist ein `useState`. Texte direkt deutsch im Code (kein i18n, laut Projektbeschreibung).

### Tests
- **Unit (Vitest):** Absenderprüfung, URL-Prüfung, Migrations-Runner (Sicherung nur bei ausstehender Migration, Aufräumen auf 5, Rollback bei Fehler), Geheimnis-Speicher mit gemocktem `safeStorage` (inkl. `basic_text`-Fall).
- **E2E (Playwright `_electron`), ein Smoke-Test:** Fenster öffnet mit Titel, Navigation wechselt Bereiche, `window.require`/`window.process` sind `undefined`, Bridge hat genau die erwarteten Funktionen. Einzelinstanz und Fehlerdialog werden manuell geprüft – automatisiert wären sie aufwendig und brüchig.

### CI, Dependabot, CodeQL
- `.github/workflows/ci.yml`: Matrix `ubuntu-latest` + `windows-latest`; `npm ci` → `typecheck` → `test` → `build` (electron-vite build, kein Installer). E2E nur auf Ubuntu unter `xvfb-run`.
- `.github/dependabot.yml`: npm und github-actions, wöchentlich, gruppiert (minor/patch zusammen), damit die PR-Flut klein bleibt.
- `.github/workflows/codeql.yml`: `javascript-typescript`, bei Push/PR auf `main` und wöchentlich.
- Actions werden auf Commit-SHA gepinnt (Supply-Chain-Schutz); Dependabot hält die SHAs aktuell.

## Risks / Trade-offs

- [better-sqlite3 braucht Build-Tools, falls für eine Plattform kein Prebuild existiert] → Prebuilds für win32-x64 und linux-x64 sind enthalten; CI auf beiden Plattformen deckt Brüche sofort auf.
- [CSP mit `'unsafe-inline'` für Styles] → Nur Styles; Skript-Ausführung bleibt blockiert, das eigentliche Risiko.
- [Linux-Nutzer ohne Schlüsselbund können keine Keys speichern] → Bewusste Entscheidung (Spec `secret-storage`); deutsche Meldung mit Lösungshinweis.
- [Migration in einer Transaktion: Schema-Änderungen, die SQLite nicht transaktional kann] → SQLite unterstützt DDL in Transaktionen; zusätzlich existiert die Sicherung.
