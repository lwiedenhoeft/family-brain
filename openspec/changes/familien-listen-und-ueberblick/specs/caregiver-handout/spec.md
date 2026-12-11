## ADDED Requirements

### Requirement: Betreuungsblatt lokal zusammenstellen
Im Bereich „Wissen“ SHALL ein Button „Betreuungsblatt erstellen“ einen Dialog öffnen, in dem die Familie auswählt, welche Inhalte aufgenommen werden: Abschnitte aus dem Familienkompass, optional weitere Notizen aus dem Wissen sowie die Termine der nächsten 1 bis 3 Tage.

#### Scenario: Inhalte auswählen und Vorschau sehen
- **WHEN** der Nutzer „Betreuungsblatt erstellen“ öffnet, Notfallkontakte, Allergien und die Termine der nächsten 2 Tage wählt
- **THEN** zeigt der Dialog eine druckfertige, übersichtliche Vorschau genau dieser Inhalte

#### Scenario: Ohne Kalenderverbindung
- **WHEN** kein Kalender verbunden ist und der Nutzer ein Betreuungsblatt erstellt
- **THEN** lässt der Dialog den Termin-Abschnitt weg und erstellt das Blatt sauber aus dem gewählten Wissen

### Requirement: Lokaler Druck und PDF-Export
Das Betreuungsblatt SHALL sich direkt über den System-Druckdialog ausdrucken oder als lokale PDF-Datei speichern lassen. Dabei MUST kein Netzwerkanruf erfolgen, und eingebettetes HTML aus Notizen oder Termintiteln MUST sicher maskiert werden.

#### Scenario: Als PDF speichern
- **WHEN** der Nutzer im Betreuungsblatt-Dialog „Als PDF speichern“ wählt und einen Zielpfad bestätigt
- **THEN** erzeugt die App eine lokale PDF-Datei an diesem Pfad ohne Internetzugriff

#### Scenario: Sonderzeichen oder HTML in Notiz
- **WHEN** eine ausgewählte Notiz `<script>alert(1)</script>` oder HTML-Tags enthält
- **THEN** erscheinen diese im Betreuungsblatt als einfacher Text und werden nicht ausgeführt
