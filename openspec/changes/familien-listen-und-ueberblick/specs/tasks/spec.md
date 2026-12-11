## ADDED Requirements

### Requirement: Gegliederter Aufgabenbereich mit Aufgaben-Spiegel
Der Bereich „Aufgaben“ SHALL über eine Tab-Leiste oben die Ansichten „Aufgaben“, „Listen“ und „Spiegel“ anbieten. Der Reiter „Spiegel“ zeigt sachlich und ohne Bewertung die Verteilung erledigter und offener Aufgaben der letzten 30 Tage nach Profil (`Elternteil A`, `Elternteil B`, `Gemeinsam`) in den jeweiligen Mitgliederfarben.

#### Scenario: Verteilung der letzten 30 Tage ansehen
- **WHEN** im letzten Monat 8 Aufgaben für Anna, 5 für Ben und 4 gemeinsame Aufgaben erledigt wurden und der Nutzer „Spiegel“ öffnet
- **THEN** zeigt die Ansicht die jeweilige Anzahl und Balken in den Mitgliederfarben ohne Punktestand oder Wertung

#### Scenario: Keine erledigten Aufgaben im Zeitraum
- **WHEN** in den letzten 30 Tagen keine Aufgabe erledigt wurde
- **THEN** zeigt „Spiegel“ einen freundlichen Leerzustand statt leerer Balken

### Requirement: Aufgabenverteilung per Chat abfragen
Die KI SHALL die aggregierte 30-Tage-Verteilung erledigter und offener Aufgaben über ein lesendes Werkzeug abfragen können, um Fragen wie „Wie ist die Aufgabenverteilung diesen Monat?“ konkret zu beantworten.

#### Scenario: Frage nach Aufgabenverteilung
- **WHEN** der Nutzer im Chat „Wie haben wir die Aufgaben diesen Monat aufgeteilt?“ fragt
- **THEN** liest die KI die aggregierten Zahlen je Profil und antwortet kurz und sachlich ohne Schreibaktion
