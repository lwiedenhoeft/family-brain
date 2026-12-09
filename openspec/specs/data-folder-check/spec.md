# data-folder-check Specification

## Purpose
Schützt die lokale Datenbank vor Beschädigung durch Sync-Programme, indem die App warnt, wenn ihr Datenordner in einem synchronisierten Ordner liegt.

## Requirements

### Requirement: Warnung bei Sync-Ordner
Liegt der App-Datenordner innerhalb eines bekannten Sync-Ordners (Dropbox, OneDrive, Google Drive, iCloud Drive, Synology Drive, Nextcloud, ownCloud), SHALL die App in den Einstellungen und im Einrichtungsschritt „Willkommen“ eine deutsche Warnung zeigen. Die App MUST trotzdem normal funktionieren.

#### Scenario: Datenordner in Dropbox
- **WHEN** der Datenordner unter einem Ordner `Dropbox` liegt
- **THEN** erscheint die Warnung mit dem Hinweis, dass Sync-Programme die Datenbank beschädigen können

#### Scenario: Normaler Ordner
- **WHEN** der Datenordner der Standardordner des Betriebssystems ist
- **THEN** erscheint keine Warnung
