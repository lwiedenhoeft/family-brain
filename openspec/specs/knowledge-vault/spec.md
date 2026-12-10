# knowledge-vault Specification

## Purpose
Speichert das Familienwissen als lesbare Markdown-Dateien auf dem Familienrechner, macht es durchsuchbar und schützt es durch eine Versionshistorie vor versehentlichem Überschreiben.

## Requirements

### Requirement: Notizen als Markdown-Dateien
Die App SHALL jede Notiz als eigene Markdown-Datei im Ordner `memory/wissen/` des App-Datenordners speichern; der Familienkompass liegt als `memory/familienkompass.md`. Fehlt der Familienkompass, legt die App ihn mit einer kurzen Vorlage an.

#### Scenario: Notiz anlegen
- **WHEN** der Nutzer die Notiz „Schuhgrößen“ anlegt
- **THEN** existiert eine Markdown-Datei für diese Notiz in `memory/wissen/`
- **AND** sie erscheint in der Notizliste

#### Scenario: Familienkompass vorhanden
- **WHEN** die App zum ersten Mal startet
- **THEN** existiert `memory/familienkompass.md` und erscheint in der Liste an erster Stelle

### Requirement: Nur Pfade innerhalb des Vaults
Die App MUST jeden Zugriff auf Notizen auf den Ordner `memory/` begrenzen und nur Dateien mit der Endung `.md` zulassen. Anfragen mit anderen Pfaden werden abgelehnt.

#### Scenario: Pfad außerhalb
- **WHEN** eine Anfrage die Notiz `../../family-brain.db` lesen oder schreiben will
- **THEN** wird sie abgelehnt und keine Datei außerhalb von `memory/` berührt

### Requirement: Notizen bearbeiten und lesen
Der Bereich „Wissen“ SHALL eine Notiz formatiert anzeigen und im Bearbeitungsmodus als Markdown-Text editierbar machen. Eingebettetes HTML MUST NOT ausgeführt oder gerendert werden.

#### Scenario: Bearbeiten
- **WHEN** der Nutzer eine Notiz ändert und speichert
- **THEN** enthält die Datei den neuen Text
- **AND** die formatierte Ansicht zeigt ihn

#### Scenario: HTML in Notiz
- **WHEN** eine Notiz `<img src=x onerror=alert(1)>` enthält
- **THEN** wird kein HTML-Element daraus erzeugt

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

### Requirement: Versionshistorie
Vor jeder Änderung und vor dem Löschen einer Notiz SHALL die App die bisherige Fassung nach `memory/.history/` kopieren. Je Notiz MUST die App die letzten 20 Fassungen behalten und ältere löschen. Jede Fassung vermerkt, ob die Änderung vom Nutzer oder von der KI kam.

#### Scenario: Fassung entsteht
- **WHEN** eine bestehende Notiz geändert wird
- **THEN** liegt die vorherige Fassung in `memory/.history/`

#### Scenario: Begrenzung
- **WHEN** eine Notiz zum 21. Mal geändert wird
- **THEN** existieren für sie genau 20 Fassungen

### Requirement: Wiederherstellen
Der Nutzer SHALL eine Notiz auf eine frühere Fassung zurücksetzen können. Das Wiederherstellen ist selbst eine Änderung und erzeugt eine Fassung des aktuellen Stands.

#### Scenario: Vorherige Version wiederherstellen
- **WHEN** der Nutzer bei einer geänderten Notiz „Vorherige Version wiederherstellen“ wählt
- **THEN** enthält die Notiz wieder den Text vor der letzten Änderung
- **AND** der überschriebene Stand liegt als Fassung in der Historie

#### Scenario: Gelöschte Notiz
- **WHEN** eine Notiz gelöscht wurde
- **THEN** liegt ihre letzte Fassung in der Historie
