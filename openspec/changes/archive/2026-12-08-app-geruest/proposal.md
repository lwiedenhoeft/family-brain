# Proposal

## Why

Alle weiteren Features (Chat, Vault, Kalender, Aufgaben) brauchen dasselbe Fundament: eine gehärtete Desktop-App, eine lokale Datenbank, die Updates ohne Datenverlust übersteht, und einen sicheren Ort für Geheimnisse. Dieses Fundament kommt zuerst, weil seine Muster (IPC, Datenzugriff, Sicherheit) alle späteren Changes prägen.

Meilenstein: **M1 – Fundament**.

## What Changes

- Neues Electron-Projekt (electron-vite, React, TypeScript) mit deutscher Grundoberfläche: Navigation zu Dashboard, Chat, Wissen und Einstellungen (vorerst Platzhalter).
- Gehärtete Fenster-Konfiguration: Sandbox, Context Isolation, keine Node-Integration, strikte Content Security Policy, keine Navigation zu fremden Inhalten, Prüfung des Absenders jeder IPC-Nachricht.
- Nur eine laufende App-Instanz gleichzeitig.
- Lokale SQLite-Datenbank im App-Datenordner; Schema-Migrationen laufen beim Start automatisch, davor wird die Datenbankdatei gesichert.
- Verschlüsselter Geheimnis-Speicher über die Betriebssystem-Schlüsselverwaltung; ohne verfügbare Verschlüsselung werden keine Geheimnisse gespeichert.
- Entwicklungs-Infrastruktur: Vitest, CI-Workflow (Typecheck, Tests, Build), Dependabot, CodeQL.

**Nicht im Scope:** Einrichtungs-Assistent, LLM-Anbindung, Chat, Vault, Google-Login, Telemetrie, Installer/Auto-Update, Backup-Funktionen für Nutzer, Sync-Ordner-Warnung (folgen in eigenen Changes).

## Capabilities

### New Capabilities
- `app-shell`: Start der Desktop-App, Einzelinstanz, Hauptfenster und deutsche Navigation.
- `app-security`: Sicherheitsgrenzen zwischen Oberfläche und App-Kern (Sandbox, CSP, Navigation, IPC-Absenderprüfung).
- `local-database`: Lokale Datenhaltung, automatische Migrationen und Sicherung vor jeder Migration.
- `secret-storage`: Verschlüsseltes Speichern und Lesen von Geheimnissen (API-Keys, OAuth-Tokens).

### Modified Capabilities

## Impact

- Neues Projektgerüst im Repo-Root (`package.json`, `src/main`, `src/preload`, `src/renderer`, `drizzle/`).
- Neue Abhängigkeiten: Electron, electron-vite, React, Tailwind, shadcn/ui, Drizzle ORM, better-sqlite3, Vitest.
- Neue GitHub-Workflows (CI, CodeQL) und `dependabot.yml`.
