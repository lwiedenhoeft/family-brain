## MODIFIED Requirements

### Requirement: Einstellungsseite
Der Bereich „Einstellungen“ SHALL den aktiven KI-Anbieter mit Key-Status, die Möglichkeit zum Wechseln oder Ersetzen des Keys, die beiden Modellnamen und den Schalter für Fehlerberichte zeigen. Beim ChatGPT-Abo SHALL statt des Key-Status das verbundene ChatGPT-Konto mit „Abmelden“ und einem Link zur Nutzungsübersicht in den ChatGPT-Einstellungen erscheinen.

#### Scenario: Key ersetzen
- **WHEN** der Nutzer einen neuen Key eingibt und erfolgreich testet
- **THEN** ersetzt der neue Key den alten

#### Scenario: Modell zurücksetzen
- **WHEN** der Nutzer ein Modellfeld leert und speichert
- **THEN** gilt wieder das Standardmodell

#### Scenario: ChatGPT-Konto anzeigen
- **WHEN** das ChatGPT-Abo aktiv ist und der Nutzer die Einstellungen öffnet
- **THEN** steht dort „Mit ChatGPT verbunden“ mit der E-Mail-Adresse des Kontos
- **AND** die Knöpfe „Abmelden“ und „Nutzung ansehen“ sind sichtbar
