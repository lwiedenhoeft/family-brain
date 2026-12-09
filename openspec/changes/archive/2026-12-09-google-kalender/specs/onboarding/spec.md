# Spec Delta

## MODIFIED Requirements

### Requirement: Schrittfolge
Der Assistent SHALL die Schritte „Willkommen“, „KI-Anbieter“, „Google-Kalender“, „Fehlerberichte“ und „Fertig“ in dieser Reihenfolge mit Fortschrittsanzeige zeigen. Ein Zurück zum vorherigen Schritt MUST möglich sein. Der Schritt „Google-Kalender“ ist optional und kann mit „Später“ übersprungen werden.

#### Scenario: Weiter ohne gültigen Key
- **WHEN** im Schritt „KI-Anbieter“ noch kein Key erfolgreich getestet und gespeichert wurde
- **THEN** ist „Weiter“ nicht möglich

#### Scenario: Zurück
- **WHEN** der Nutzer im Schritt „Fehlerberichte“ „Zurück“ wählt
- **THEN** erscheint wieder „Google-Kalender“

#### Scenario: Kalender überspringen
- **WHEN** der Nutzer im Schritt „Google-Kalender“ „Später“ wählt
- **THEN** erscheint „Fehlerberichte“, ohne dass eine Verbindung besteht
