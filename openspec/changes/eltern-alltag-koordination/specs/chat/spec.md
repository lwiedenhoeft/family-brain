## ADDED Requirements

### Requirement: Arbeits- und Schicht-Ausnahmen gegen den Wochenrhythmus prüfen
Nennt ein Elternteil im Chat oder über das Dashboard eine Arbeits- oder Schicht-Ausnahme (z. B. Dienstreise, frühes Meeting, Spätdienst), SHALL die KI den Zeitraum gegen den Wochenrhythmus im Familienkompass und die bestehenden Kalendertermine prüfen, betroffene Hol-/Bring- oder Betreuungslücken benennen und passende Einträge als Action-Cards vorschlagen.

#### Scenario: Dienstreise kollidiert mit Abhol-Rhythmus
- **WHEN** im Familienkompass steht, dass Anna donnerstags um 16 Uhr abholt, und Anna „Ich bin Donnerstag auf Dienstreise“ sendet
- **THEN** weist die KI auf die Abhol-Lücke am Donnerstag hin und schlägt einen entsprechenden Hinweis-Termin oder eine Abstimmungs-Aufgabe zur Bestätigung vor
