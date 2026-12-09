# app-updates Specification

## Purpose
Hält installierte Apps ohne Zutun der Familie aktuell und stellt Installer für Windows und Linux bereit.

## Requirements

### Requirement: Automatische Updates
Eine installierte App SHALL beim Start und danach alle 6 Stunden nach Updates in den GitHub Releases suchen, sie im Hintergrund laden und beim Beenden installieren. Die Einstellungen zeigen die Version und ob ein Update bereitliegt. Fehler bei der Suche MUST still ins Log geschrieben werden.

#### Scenario: Update bereit
- **WHEN** eine neue Version geladen wurde
- **THEN** zeigen die Einstellungen „Update auf <Version> wird beim Beenden installiert“

### Requirement: Installer
Für jede Version (Git-Tag `v*`) SHALL ein Workflow Installer für Windows (NSIS) und Linux (AppImage, deb) bauen und als GitHub Release veröffentlichen.

#### Scenario: Version veröffentlichen
- **WHEN** der Tag `v0.2.0` gepusht wird
- **THEN** enthält das Release `v0.2.0` die Installer und die Update-Metadaten
