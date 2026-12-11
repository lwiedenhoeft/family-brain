# app-settings Specification

## Purpose
Bietet eine Einstellungsseite und speichert nicht geheime Einstellungen dauerhaft, damit Familien Entscheidungen aus der Einrichtung später ändern können.

## Requirements

### Requirement: Dauerhafte Einstellungen
Die App SHALL nicht geheime Einstellungen (aktiver Anbieter, Modellnamen, Fehlerberichte, Einrichtungsstatus, Erscheinungsbild) lokal in der Datenbank speichern. Geheimnisse MUST NOT dort im Klartext landen.

#### Scenario: Neustart
- **WHEN** eine Einstellung geändert und die App neu gestartet wird
- **THEN** ist die geänderte Einstellung wirksam

#### Scenario: Ungültiges Erscheinungsbild abweisen
- **WHEN** ein ungültiger Wert für das Erscheinungsbild gespeichert werden soll
- **THEN** lehnt der Main-Prozess die Änderung ab und die bestehende Einstellung bleibt unverändert

### Requirement: Einstellungsseite
Der Bereich „Einstellungen“ SHALL den aktiven KI-Anbieter mit Key-Status, die Möglichkeit zum Wechseln oder Ersetzen des Keys, die beiden Modellnamen, das Erscheinungsbild („System“, „Hell“, „Dunkel“) und den Schalter für Fehlerberichte zeigen. Die Bereiche SHALL in klar abgegrenzte Karten-Gruppen gegliedert sein, damit Familien sich ohne langes Suchen zurechtfinden.

#### Scenario: Key ersetzen
- **WHEN** der Nutzer einen neuen Key eingibt und erfolgreich testet
- **THEN** ersetzt der neue Key den alten

#### Scenario: Modell zurücksetzen
- **WHEN** der Nutzer ein Modellfeld leert und speichert
- **THEN** gilt wieder das Standardmodell

#### Scenario: Erscheinungsbild ändern
- **WHEN** der Nutzer in den Einstellungen zwischen „System“, „Hell“ und „Dunkel“ wechselt
- **THEN** übernimmt die Oberfläche das gewählte Farbschema unmittelbar und speichert die Wahl dauerhaft
