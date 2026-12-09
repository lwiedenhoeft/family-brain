# background-run Specification

## Purpose
Hält das Family Brain im Hintergrund lauffähig, damit geplante Aufgaben wie das Wochenbriefing auch ohne geöffnetes Fenster stattfinden.

## Requirements

### Requirement: Tray statt Beenden
Schließt der Nutzer das Hauptfenster, SHALL die App im Tray weiterlaufen. Das Tray-Menü bietet „Family Brain öffnen“ und „Beenden“. Beim ersten Schließen erklärt ein Hinweis, dass die App im Hintergrund weiterläuft.

#### Scenario: Fenster schließen
- **WHEN** der Nutzer das Fenster schließt
- **THEN** läuft die App weiter und ist über das Tray-Symbol wieder zu öffnen

#### Scenario: Beenden
- **WHEN** der Nutzer im Tray „Beenden“ wählt
- **THEN** beendet sich die App vollständig

### Requirement: Autostart
Die App SHALL sich standardmäßig beim Anmelden des Benutzers automatisch und ohne Fenster starten. Die Einstellung „Beim Anmelden starten“ schaltet das ab.

#### Scenario: Autostart abschalten
- **WHEN** der Nutzer „Beim Anmelden starten“ ausschaltet
- **THEN** startet die App beim nächsten Anmelden nicht mehr automatisch
