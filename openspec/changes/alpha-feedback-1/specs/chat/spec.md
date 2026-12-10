## ADDED Requirements

### Requirement: Merken heißt Wissen
Bittet der Nutzer die KI, sich etwas zu merken oder zu notieren („Merk dir …“, „Notier dir …“), SHALL die KI eine Notiz im Familienwissen vorschlagen (bzw. eine bestehende ergänzen), keine Aufgabe. Eine Aufgabe schlägt sie nur vor, wenn etwas zu erledigen ist. Nach jeder ausgeführten oder vorgeschlagenen Änderung MUST die Antwort der KI den Speicherort in Alltagssprache nennen („im Wissen“, „bei den Aufgaben“).

#### Scenario: Fakt merken
- **WHEN** der Nutzer schreibt „Merk dir: Lena hat Schuhgröße 32“
- **THEN** schlägt die KI eine Notiz im Wissen vor und keine Aufgabe
- **AND** ihre Antwort sagt, dass es im Wissen gespeichert wird

#### Scenario: Erinnerung
- **WHEN** der Nutzer schreibt „Erinner mich Freitag an den Turnbeutel“
- **THEN** schlägt die KI eine Aufgabe für Freitag vor
- **AND** ihre Antwort sagt, dass es bei den Aufgaben steht
