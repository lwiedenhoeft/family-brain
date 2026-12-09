# Proposal

## Why

Nicht-technische Familien brauchen drei Dinge, damit sie der App ihre Daten anvertrauen: ein einfaches Backup samt Wiederherstellung, Updates ohne Zutun und Installer, die per Doppelklick funktionieren. Für Hilfe im Fehlerfall braucht es außerdem einen einfachen Weg, das Log zu teilen.

Meilenstein: **M3 – Betrieb & Verteilung**.

## What Changes

- „Backup erstellen“ (ZIP mit Datenbank, Wissen, Uploads) und „Backup laden“ (Wiederherstellung mit Neustart; der vorherige Stand wird vorher gesichert).
- Automatisches wöchentliches Backup in einen gewählten Ordner (z. B. externe Festplatte); die letzten 4 bleiben.
- Automatische Updates aus GitHub Releases; installiert beim Beenden.
- Installer für Windows (NSIS) und Linux (AppImage, deb) über einen Release-Workflow bei Versions-Tags.
- „Log kopieren“ in den Einstellungen; Log-Rotation ab 1 MB.

**Nicht im Scope:** Code-Signing, macOS, Cloud-Backup, verschlüsselte Backups (Geheimnisse sind nicht enthalten, siehe Design).

## Capabilities

### New Capabilities
- `backup`: Manuelle und automatische Backups und deren Wiederherstellung.
- `app-updates`: Automatische Updates und Release-Installer.
- `support-log`: Log-Rotation und Log teilen.

### Modified Capabilities

## Impact

- Neue Abhängigkeiten `fflate`, `electron-updater`.
- Neue Einstellungen `backupFolder`; Job `auto-backup`.
- `.github/workflows/release.yml`; `electron-builder.yml` mit GitHub-Publish.
