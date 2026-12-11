## MODIFIED Requirements

### Requirement: Schrittfolge
Der Assistent SHALL die Schritte „Willkommen“, „KI-Anbieter“, „Google-Kalender“, „Auf dem Handy“, „Fehlerberichte“ und „Fertig“ in dieser Reihenfolge mit Fortschrittsanzeige zeigen. Ein Zurück zum vorherigen Schritt MUST möglich sein. Die Schritte „Google-Kalender“ und „Auf dem Handy“ sind optional und können jeweils mit „Später“ übersprungen werden.

#### Scenario: Weiter ohne gültigen Key
- **WHEN** im Schritt „KI-Anbieter“ weder ein Key erfolgreich getestet und gespeichert noch eine ChatGPT-Anmeldung erfolgreich geprüft wurde
- **THEN** ist „Weiter“ nicht möglich

#### Scenario: Weiter mit ChatGPT-Abo
- **WHEN** im Schritt „KI-Anbieter“ die ChatGPT-Anmeldung gelungen und das Abo geprüft ist
- **THEN** ist „Weiter“ möglich, ohne dass ein Key eingegeben wurde

#### Scenario: Zurück
- **WHEN** der Nutzer im Schritt „Fehlerberichte“ „Zurück“ wählt
- **THEN** erscheint wieder „Auf dem Handy“

#### Scenario: Kalender überspringen
- **WHEN** der Nutzer im Schritt „Google-Kalender“ „Später“ wählt
- **THEN** erscheint „Auf dem Handy“, ohne dass eine Kalender-Verbindung besteht

#### Scenario: Mobilen Zugriff überspringen
- **WHEN** der Nutzer im Schritt „Auf dem Handy“ „Später“ wählt
- **THEN** erscheint „Fehlerberichte“, und der mobile Zugriff bleibt ausgeschaltet
