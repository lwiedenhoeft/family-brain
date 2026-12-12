## ADDED Requirements

### Requirement: Konfigurations- und Kalender-Abo-Änderungen immer bestätigen
Jeder Vorschlag der KI zur Änderung von App-Einstellungen (`settings.update`) oder `.ics`-Kalender-Abos (`feed.add`, `feed.update`, `feed.remove`) MUST immer als bestätigungspflichtige Action-Card erscheinen; Auto-Approve gilt für sie nie. Einstellungs-Karten zeigen klar Vorher und Nachher; neue `.ics`-Abos zeigen Name, Host, vollständige URL, ein Warn-Badge sowie – sofern sicher vorab geprüft – Beispiel-Termine.

#### Scenario: Einstellungs-Vorschlag trotz Auto-Approve
- **WHEN** Auto-Approve an ist und die KI vorschlägt, das Erscheinungsbild auf „Dunkel“ umzustellen
- **THEN** erscheint eine Action-Card mit „Erscheinungsbild: System → Dunkel“, und die Änderung wird erst nach „Bestätigen“ wirksam

#### Scenario: Neues Kalender-Abo mit Warn-Badge und Vorschau
- **WHEN** die KI ein neues `.ics`-Abo vorschlägt
- **THEN** zeigt die Action-Card ein hervorgehobenes Warn-Badge („Ruft künftig Termine aus dem Internet ab – Bestätigung nötig“), die vollständige URL und ggf. gefundene Beispiel-Termine
