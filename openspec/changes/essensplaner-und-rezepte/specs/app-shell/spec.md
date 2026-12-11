## MODIFIED Requirements

### Requirement: Grundnavigation
Das Hauptfenster SHALL eine kompakte linke Navigation zu den Bereichen „Dashboard“, „Chat“, „Aufgaben“, „Essen“, „Wissen“, „Kennenlernen“ und „Einstellungen“ bieten sowie in der Kopfzeile einen direkten Umschalter für den „Tafel-Modus“. Bereiche ohne Funktion zeigen einen Platzhalter.

#### Scenario: Bereich wechseln
- **WHEN** der Nutzer in der Navigation „Essen“ wählt
- **THEN** zeigt das Hauptfenster den Bereich „Essen“
- **AND** der gewählte Eintrag ist in der Navigation hervorgehoben

#### Scenario: Startbereich
- **WHEN** die App startet
- **THEN** ist „Dashboard“ der angezeigte Bereich
