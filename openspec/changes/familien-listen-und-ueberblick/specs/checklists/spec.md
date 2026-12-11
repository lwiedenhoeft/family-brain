## ADDED Requirements

### Requirement: Einkaufs- und Packlisten lokal verwalten
Die App SHALL im Bereich „Aufgaben“ unter dem Reiter „Listen“ eine Standard-Einkaufsliste sowie beliebig viele wiederverwendbare Packlisten lokal in SQLite speichern. Nutzer können Listen anlegen und löschen sowie Einträge hinzufügen, abhaken und entfernen.

#### Scenario: Eintrag auf Einkaufsliste setzen
- **WHEN** der Nutzer in der Einkaufsliste „Hafermilch“ einträgt und bestätigt
- **THEN** erscheint „Hafermilch“ offen in der Einkaufsliste und bleibt nach einem Neustart erhalten

#### Scenario: Packliste wiederverwenden
- **WHEN** der Nutzer auf einer Packliste („Schwimmbad“) mit 5 abgehakten Einträgen „Alle Häkchen zurücksetzen“ wählt
- **THEN** bleiben alle 5 Einträge erhalten und stehen wieder als offen bereit

#### Scenario: Einkaufsliste aufräumen
- **WHEN** der Nutzer in der Einkaufsliste „Erledigte leeren“ wählt
- **THEN** werden nur die abgehakten Einträge entfernt; offene Einträge bleiben stehen

### Requirement: Listen per Chat ergänzen
Die KI SHALL bestehende Listen ohne Rückfrage lesen und neue Einträge für eine Liste vorschlagen können. Vorschläge folgen denselben Freigabe-Regeln wie Aufgaben (Action-Card; Auto-Approve nur bei eigener lokaler Anweisung ohne externe Inhalte).

#### Scenario: Einkauf per Chat hinzufügen
- **WHEN** der Nutzer im Chat „Schreib Milch und Äpfel auf die Einkaufsliste“ schreibt und Auto-Approve aus ist
- **THEN** erscheint eine Action-Card für die Einkaufsliste, und die Einträge werden erst nach Bestätigung gespeichert

#### Scenario: Eintrag aus externem Inhalt
- **WHEN** im Chat-Verlauf ein Elternbrief-Foto liegt und die KI „Regenjacke“ für eine Packliste vorschlägt, während Auto-Approve an ist
- **THEN** erscheint trotzdem eine bestätigungspflichtige Action-Card

### Requirement: Optionaler mobiler Einkaufslisten-Abgleich
Ist „Mobiler Zugriff“ (Notion) aktiviert, SHALL der Nutzer optional zuschalten können, dass die Einkaufsliste zusätzlich im eigenen Notion-Konto abgeglichen wird (standardmäßig aus). Von dort zurückgelesene Einträge MUST als externe Inhalte markiert werden und Auto-Approve im Chat-Zug sperren; `site/datenschutz.html` beschreibt diesen optionalen Fluss.

#### Scenario: Mobiler Einkaufslisten-Abgleich aus
- **WHEN** „Mobiler Zugriff“ aktiv ist, die Option „Einkaufsliste synchronisieren“ aber aus bleibt
- **THEN** verlassen keine Einkaufslisten-Einträge den Rechner

#### Scenario: Unterwegs ergänzter Eintrag
- **WHEN** ein Eintrag aus Notion in die lokale Einkaufsliste zurückgelesen wird und die KI die Liste im Chat liest
- **THEN** gilt der Chat-Zug als extern beeinflusst und fordert für alle Vorschläge eine Bestätigung
