# Spec Delta

## MODIFIED Requirements

### Requirement: Keine Berechtigungen ohne Bedarf
Die App SHALL Berechtigungsanfragen der Oberfläche standardmäßig ablehnen. Ausgenommen ist ausschließlich der Mikrofonzugriff (nur Audio, keine Kamera) für das eigene Hauptfenster, der für die Spracheingabe benötigt wird.

#### Scenario: Unangeforderte Berechtigung
- **WHEN** die Oberfläche eine andere Berechtigung als das Mikrofon anfragt (z. B. Kamera, Standort, Benachrichtigungen)
- **THEN** wird die Anfrage abgelehnt

#### Scenario: Mikrofon für Spracheingabe
- **WHEN** das eigene Hauptfenster nur Audio anfragt
- **THEN** wird die Anfrage erlaubt
