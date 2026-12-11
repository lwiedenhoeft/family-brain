## ADDED Requirements

### Requirement: Einstellungen für lokalen MCP-Zugang
Die Einstellungen SHALL einen eingeklappten, klar als „Für Fortgeschrittene“ gekennzeichneten Abschnitt für den lokalen MCP-Zugang enthalten. Dort lassen sich Aktivierung und lokale Schreibfreigabe dauerhaft speichern (beide standardmäßig aus), die Client-Konfiguration in die Zwischenablage kopieren und der Zugangsschlüssel erneuern.

#### Scenario: Abschnitt standardmäßig eingeklappt
- **WHEN** der Nutzer die Einstellungsseite öffnet und den MCP-Zugang nicht aktiviert hat
- **THEN** bleibt der Abschnitt „Lokaler MCP-Zugang (für Fortgeschrittene)“ kompakt eingeklappt, um normale Familien nicht abzulenken

#### Scenario: Konfiguration kopieren ohne Schlüsselanzeige im UI
- **WHEN** der Nutzer bei aktiviertem MCP-Zugang „Konfiguration kopieren“ wählt
- **THEN** schreibt der App-Kern den vollständigen JSON-Konfigurationsblock direkt in die Zwischenablage, ohne das Token im Renderer sichtbar zu machen
