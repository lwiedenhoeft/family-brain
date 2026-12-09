# Design

## Decisions

### Backup-Format
ZIP (fflate, synchron, reines JS) mit `family-brain.db` (über die SQLite-Online-Backup-API in eine Temp-Datei, damit WAL-Daten enthalten sind), `memory/**`, `uploads/**` und `backup.json` (App-Version, Zeitpunkt). Die Tabelle `secrets` wird in der Kopie geleert: die Werte sind mit dem Schlüsselbund dieses Rechners verschlüsselt und anderswo nutzlos; so bleibt das Backup frei von Geheimnissen.

### Wiederherstellung über Neustart
Die laufende App hält die Datenbank offen. Daher: prüfen und nach `<userData>/restore-pending/` entpacken → `app.relaunch()` + `app.exit()`. Beim nächsten Start, vor dem Öffnen der Datenbank: aktuellen Stand nach `backups/pre-restore-<zeit>/` verschieben, Dateien aus `restore-pending` übernehmen. Migrationen laufen danach normal (älteres Backup wird aktualisiert). Prüfung: nur Einträge `family-brain.db`, `backup.json`, `memory/…`, `uploads/…`; keine absoluten Pfade, kein `..`, keine Backslashes; `family-brain.db` muss existieren und mit dem SQLite-Header beginnen.

### Wochen-Backup
Job `auto-backup` in `jobs`; fällig, wenn letzter Lauf älter als 7 Tage; Prüfung im selben Minuten-Takt wie das Briefing. Nicht erreichbarer Ordner → kein `last_run`-Update (wird später erneut versucht), Status in den Einstellungen.

### Updates
`electron-updater` nur in gepackten Builds, `autoDownload`, `autoInstallOnAppQuit`. Publish-Ziel GitHub (öffentliches Repo, kein Token im Client). Release-Workflow baut mit `--publish always` und `GH_TOKEN`; Build-Variablen (Google-Client, Sentry-DSN) kommen aus Repository-Secrets.
