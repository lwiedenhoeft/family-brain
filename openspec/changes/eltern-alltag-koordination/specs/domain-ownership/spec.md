## ADDED Requirements

### Requirement: Zuständigkeitsbereiche im Familienkompass erfassen und anzeigen
Die App SHALL feste Zuständigkeitsbereiche der Familie (z. B. „Kinderarzt & Impfungen: Ben“, „Kita & Schule: Anna“) strukturiert im Familienkompass (`familienkompass.md`) halten und im Bereich „Aufgaben“ unter „Spiegel“ als ruhige, sachliche Übersicht „Wer kümmert sich um was?“ anzeigen – ohne Punktesystem oder Bewertung.

#### Scenario: Zuständigkeiten im Spiegel sichtbar
- **WHEN** im Familienkompass ein Abschnitt „Zuständigkeiten“ mit Bereichs-Zuordnungen steht und der Nutzer „Aufgaben → Spiegel“ öffnet
- **THEN** zeigt eine ruhige Übersicht die jeweiligen Bereiche je Profil in den Mitgliederfarben

#### Scenario: Keine Bereiche eingetragen
- **WHEN** noch keine Zuständigkeitsbereiche gepflegt sind
- **THEN** zeigt der Bereich einen kurzen, einladenden Hinweis mit Link zum Familienkompass

### Requirement: Bereichs-Zuständigkeit als Standard für Aufgabenvorschläge
Schlägt die KI im Chat eine neue Aufgabe vor und der Nutzer hat keine Person genannt, SHALL sie anhand der Zuständigkeitsbereiche aus dem Familienkompass automatisch das zuständige Elternteil vorschlagen statt pauschal „Gemeinsam“ oder das gerade aktive Profil zu wählen.

#### Scenario: Kinderarzt-Aufgabe geht automatisch an zuständiges Elternteil
- **WHEN** im Familienkompass „Gesundheit & Kinderarzt: Ben“ steht und Anna im Chat „U8-Termin vereinbaren“ schreibt
- **THEN** schlägt die KI als Zuständigkeit „Ben“ vor, und Anna kann den Vorschlag wie gewohnt bestätigen oder ändern
