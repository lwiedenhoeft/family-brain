## MODIFIED Requirements

### Requirement: Notizen als Markdown-Dateien
Die App SHALL jede Notiz als eigene Markdown-Datei im Ordner `memory/wissen/` (sowie Rezepte im Unterordner `memory/wissen/rezepte/`) des App-Datenordners speichern; der Familienkompass liegt als `memory/familienkompass.md`. Fehlt der Familienkompass, legt die App ihn mit einer kurzen Vorlage an.

#### Scenario: Notiz anlegen
- **WHEN** der Nutzer die Notiz „Schuhgrößen“ anlegt
- **THEN** existiert eine Markdown-Datei für diese Notiz in `memory/wissen/`
- **AND** sie erscheint in der Notizliste

#### Scenario: Rezept-Notiz anlegen
- **WHEN** ein importiertes Rezept „Linsensuppe“ bestätigt wird
- **THEN** existiert eine Markdown-Datei unter `memory/wissen/rezepte/`
- **AND** die Volltextsuche und die Versionshistorie (`.history/`) erfassen sie wie jede andere Notiz

#### Scenario: Familienkompass vorhanden
- **WHEN** die App zum ersten Mal startet
- **THEN** existiert `memory/familienkompass.md` und erscheint in der Liste an erster Stelle

## ADDED Requirements

### Requirement: Filter für Notizen und Rezepte
Im Bereich „Wissen“ SHALL oberhalb der Notizliste eine kompakte Filter-Auswahl („Alle“ | „Notizen“ | „Rezepte“) die Einträge nach Bereich filtern, ohne die Volltextsuche einzuschränken.

#### Scenario: Nur Rezepte anzeigen
- **WHEN** der Nutzer im Bereich „Wissen“ den Filter „Rezepte“ wählt
- **THEN** zeigt die Liste nur Dateien aus `memory/wissen/rezepte/`
