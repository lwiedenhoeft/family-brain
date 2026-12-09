# app-settings Specification

## Purpose
Bietet eine Einstellungsseite und speichert nicht geheime Einstellungen dauerhaft, damit Familien Entscheidungen aus der Einrichtung später ändern können.

## Requirements

### Requirement: Dauerhafte Einstellungen
Die App SHALL nicht geheime Einstellungen (aktiver Anbieter, Modellnamen, Fehlerberichte, Einrichtungsstatus) lokal in der Datenbank speichern. Geheimnisse MUST NOT dort im Klartext landen.

#### Scenario: Neustart
- **WHEN** eine Einstellung geändert und die App neu gestartet wird
- **THEN** ist die geänderte Einstellung wirksam

### Requirement: Einstellungsseite
Der Bereich „Einstellungen“ SHALL den aktiven KI-Anbieter mit Key-Status, die Möglichkeit zum Wechseln oder Ersetzen des Keys, die beiden Modellnamen und den Schalter für Fehlerberichte zeigen.

#### Scenario: Key ersetzen
- **WHEN** der Nutzer einen neuen Key eingibt und erfolgreich testet
- **THEN** ersetzt der neue Key den alten

#### Scenario: Modell zurücksetzen
- **WHEN** der Nutzer ein Modellfeld leert und speichert
- **THEN** gilt wieder das Standardmodell
