# backup Specification

## Purpose
Schützt die Familiendaten vor Verlust durch einfache Backups auf einen anderen Datenträger und eine sichere Wiederherstellung.

## Requirements

### Requirement: Backup erstellen
„Backup erstellen“ SHALL eine ZIP-Datei mit Datenbank, Wissen (inkl. Historie) und Uploads an einem vom Nutzer gewählten Ort speichern. Gespeicherte Geheimnisse (API-Keys, Google-Zugang) MUST NOT im Klartext enthalten sein; nach einer Wiederherstellung auf einem anderen Rechner müssen sie neu eingegeben werden.

#### Scenario: Backup speichern
- **WHEN** der Nutzer „Backup erstellen“ wählt und einen Speicherort bestätigt
- **THEN** liegt dort eine ZIP-Datei, die Datenbank, Notizen und Uploads enthält

### Requirement: Backup laden
„Backup laden“ SHALL ein gewähltes Backup prüfen, den aktuellen Stand vorher sichern, das Backup einspielen und die App neu starten. Ungültige oder manipulierte Dateien (fremde Pfade, fehlende oder beschädigte Datenbank, übergroßer Inhalt) MUST abgelehnt werden, ohne etwas zu verändern. Scheitert das Einspielen beim Neustart, SHALL die App mit dem vorherigen Stand starten.

#### Scenario: Wiederherstellen
- **WHEN** der Nutzer ein gültiges Backup lädt und bestätigt
- **THEN** startet die App neu mit den Daten aus dem Backup
- **AND** der vorherige Stand liegt im Ordner `backups/`

#### Scenario: Manipulierte Datei
- **WHEN** eine ZIP-Datei einen Eintrag `../../evil` enthält
- **THEN** wird sie abgelehnt und nichts verändert

#### Scenario: Einspielen scheitert
- **WHEN** beim Neustart eine Datei gesperrt ist und das Einspielen abbricht
- **THEN** startet die App mit dem vorherigen Stand, und das Backup liegt beiseitegelegt im Datenordner

### Requirement: Automatisches Wochen-Backup
Ist ein Backup-Ordner gewählt, SHALL die App einmal pro Woche dort ein Backup ablegen (verpasste Wochen werden beim Start nachgeholt) und die vier neuesten automatischen Backups behalten; von Hand erstellte Backups im selben Ordner bleiben unberührt. Ist der Ordner nicht erreichbar (z. B. Festplatte nicht angeschlossen), zeigt die Einstellungsseite das Datum des letzten erfolgreichen Backups und einen Hinweis.

#### Scenario: Festplatte fehlt
- **WHEN** der Backup-Ordner beim geplanten Lauf nicht existiert
- **THEN** wird kein Fehler angezeigt, aber die Einstellungen zeigen „Letztes Backup: <Datum>“ und „Backup-Ordner nicht erreichbar“
