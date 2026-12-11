## MODIFIED Requirements

### Requirement: Grundnavigation
Das Hauptfenster SHALL eine kompakte linke Navigation zu den Bereichen „Dashboard“, „Chat“, „Aufgaben“, „Wissen“, „Kennenlernen“ und „Einstellungen“ bieten sowie in der Kopfzeile einen direkten Umschalter für den „Tafel-Modus“. Bereiche ohne Funktion zeigen einen Platzhalter.

#### Scenario: Bereich wechseln
- **WHEN** der Nutzer in der Navigation „Wissen“ wählt
- **THEN** zeigt das Hauptfenster den Bereich „Wissen“
- **AND** der gewählte Eintrag ist in der Navigation hervorgehoben

#### Scenario: Startbereich
- **WHEN** die App startet
- **THEN** ist „Dashboard“ der angezeigte Bereich

#### Scenario: Tafel-Modus aus der Kopfzeile öffnen
- **WHEN** der Nutzer in der Kopfzeile den Button „Tafel-Modus“ aktiviert
- **THEN** öffnet sich der Vollbild-Tafel-Modus, ohne die linke Navigation um einen weiteren Eintrag zu verlängern
