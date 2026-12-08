# local-database Specification

## Purpose
Hält alle strukturierten Familiendaten in einer einzigen lokalen Datenbankdatei und sorgt dafür, dass App-Updates das Datenbankschema anpassen, ohne Daten zu verlieren.

## Requirements

### Requirement: Lokale Datenbankdatei
Die App SHALL strukturierte Daten in einer einzelnen Datenbankdatei im App-Datenordner des Benutzerkontos speichern. Fehlt die Datei, wird sie beim Start angelegt.

#### Scenario: Erster Start ohne Datenbank
- **WHEN** die App zum ersten Mal startet
- **THEN** existiert danach die Datenbankdatei im App-Datenordner
- **AND** das aktuelle Schema ist angelegt

#### Scenario: Daten überdauern Neustart
- **WHEN** Daten gespeichert wurden und die App neu gestartet wird
- **THEN** sind die Daten unverändert vorhanden

### Requirement: Automatische Migration beim Start
Die App SHALL beim Start alle noch nicht angewendeten Schema-Migrationen in der vorgesehenen Reihenfolge anwenden, bevor die Oberfläche auf Daten zugreift.

#### Scenario: Update mit neuer Migration
- **WHEN** eine neue App-Version mit einer zusätzlichen Migration startet
- **THEN** wendet die App genau diese Migration an
- **AND** die vorhandenen Daten bleiben erhalten

#### Scenario: Keine ausstehende Migration
- **WHEN** die App startet und das Schema aktuell ist
- **THEN** wird keine Migration ausgeführt und keine Sicherung angelegt

### Requirement: Sicherung vor jeder Migration
Bevor die App eine Migration auf eine bestehende Datenbank anwendet, SHALL sie eine vollständige Kopie der Datenbankdatei mit Zeitstempel im App-Datenordner ablegen. Es werden die letzten 5 dieser Sicherungen behalten.

#### Scenario: Sicherung entsteht
- **WHEN** eine ausstehende Migration auf eine bestehende Datenbank angewendet wird
- **THEN** existiert vorher eine Kopie der Datenbankdatei mit Zeitstempel im Namen

#### Scenario: Alte Sicherungen werden aufgeräumt
- **WHEN** nach einer Migration mehr als 5 Sicherungen existieren
- **THEN** werden die ältesten gelöscht, bis 5 übrig sind

### Requirement: Fehlgeschlagene Migration
Schlägt eine Migration fehl, SHALL die Datenbank im Zustand vor der Migration bleiben und die App mit einem Startfehler (siehe `app-shell`) stoppen, der auf die Sicherung hinweist.

#### Scenario: Migration bricht ab
- **WHEN** eine Migration während der Ausführung fehlschlägt
- **THEN** enthält die Datenbank weiterhin das vorherige Schema und die vorherigen Daten
- **AND** die App zeigt einen Startfehler mit dem Pfad der Sicherung
