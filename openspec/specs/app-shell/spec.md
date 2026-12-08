# app-shell Specification

## Purpose
Startet die Family-Brain-Desktop-App, stellt sicher, dass nur eine Instanz läuft, und bietet die deutsche Grundnavigation, an die spätere Features andocken.

## Requirements

### Requirement: Hauptfenster beim Start
Die App SHALL beim Start ein Hauptfenster mit deutscher Oberfläche öffnen.

#### Scenario: Erster Start
- **WHEN** der Nutzer die App startet
- **THEN** öffnet sich ein Hauptfenster mit dem Titel „Family Brain“
- **AND** alle sichtbaren Texte sind deutsch

### Requirement: Grundnavigation
Das Hauptfenster SHALL eine Navigation zu den Bereichen „Dashboard“, „Chat“, „Wissen“ und „Einstellungen“ bieten. Bereiche ohne Funktion zeigen einen Platzhalter.

#### Scenario: Bereich wechseln
- **WHEN** der Nutzer in der Navigation „Wissen“ wählt
- **THEN** zeigt das Hauptfenster den Bereich „Wissen“
- **AND** der gewählte Eintrag ist in der Navigation hervorgehoben

#### Scenario: Startbereich
- **WHEN** die App startet
- **THEN** ist „Dashboard“ der angezeigte Bereich

### Requirement: Einzelinstanz
Die App SHALL höchstens eine laufende Instanz pro Benutzerkonto zulassen, damit nie zwei Prozesse gleichzeitig in dieselbe Datenbank schreiben.

#### Scenario: Zweiter Start
- **WHEN** die App bereits läuft und der Nutzer sie erneut startet
- **THEN** beendet sich die zweite Instanz sofort
- **AND** das Fenster der laufenden Instanz wird in den Vordergrund geholt

### Requirement: Verständlicher Startfehler
Kann die App beim Start nicht fortfahren (z. B. Datenbank-Migration fehlgeschlagen), SHALL sie eine deutsche Fehlermeldung mit dem Hinweis auf den Speicherort der Sicherung anzeigen statt sich kommentarlos zu beenden.

#### Scenario: Startfehler
- **WHEN** beim Start ein nicht behebbarer Fehler auftritt
- **THEN** zeigt die App einen deutschen Fehlerdialog mit kurzer Beschreibung
- **AND** schreibt die technischen Details in die lokale Log-Datei
