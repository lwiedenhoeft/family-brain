## MODIFIED Requirements

### Requirement: Einstellungsseite
Der Bereich „Einstellungen“ SHALL den aktiven KI-Anbieter mit Key-Status, die Möglichkeit zum Wechseln oder Ersetzen des Keys, die beiden Modellnamen, das Erscheinungsbild („System“, „Hell“, „Dunkel“) und den Schalter für Fehlerberichte zeigen. Die Bereiche SHALL in klar abgegrenzte Karten-Gruppen gegliedert sein, damit Familien sich ohne langes Suchen zurechtfinden. Beim ChatGPT-Abo SHALL statt des Key-Status das verbundene ChatGPT-Konto mit „Abmelden“ und einem Link zur Nutzungsübersicht in den ChatGPT-Einstellungen erscheinen.

#### Scenario: Key ersetzen
- **WHEN** der Nutzer einen neuen Key eingibt und erfolgreich testet
- **THEN** ersetzt der neue Key den alten

#### Scenario: Modell zurücksetzen
- **WHEN** der Nutzer ein Modellfeld leert und speichert
- **THEN** gilt wieder das Standardmodell

#### Scenario: Erscheinungsbild ändern
- **WHEN** der Nutzer in den Einstellungen zwischen „System“, „Hell“ und „Dunkel“ wechselt
- **THEN** übernimmt die Oberfläche das gewählte Farbschema unmittelbar und speichert die Wahl dauerhaft

#### Scenario: ChatGPT-Konto anzeigen
- **WHEN** das ChatGPT-Abo aktiv ist und der Nutzer die Einstellungen öffnet
- **THEN** steht dort „Mit ChatGPT verbunden“ mit der E-Mail-Adresse des Kontos
- **AND** die Knöpfe „Abmelden“ und „Nutzung ansehen“ sind sichtbar
