## MODIFIED Requirements

### Requirement: Volltextsuche
Die App SHALL alle Notizen nach Wörtern durchsuchen und Treffer mit Titel und Textausschnitt anzeigen. Ein Klick auf einen Treffer MUST die Notiz öffnen. Änderungen außerhalb der App (z. B. im Dateimanager) werden beim nächsten Start berücksichtigt.

#### Scenario: Treffer
- **WHEN** der Nutzer „Schuh“ sucht und eine Notiz „Größe 32 Schuhe“ existiert
- **THEN** erscheint diese Notiz als Treffer mit Ausschnitt

#### Scenario: Treffer öffnen
- **WHEN** der Nutzer auf einen Suchtreffer klickt
- **THEN** wird diese Notiz rechts angezeigt und lässt sich bearbeiten

#### Scenario: Per Chat gemerkte Notiz
- **WHEN** im Chat „Merk dir: Lena hat Schuhgröße 32“ bestätigt wurde und der Nutzer im Wissen „Schuhgröße“ sucht
- **THEN** erscheint die neue Notiz als Treffer

#### Scenario: Externe Änderung
- **WHEN** eine Notizdatei außerhalb der App geändert wurde und die App startet
- **THEN** findet die Suche den neuen Inhalt
