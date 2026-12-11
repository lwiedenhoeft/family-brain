## ADDED Requirements

### Requirement: Bündel-Bestätigung mehrerer Vorschläge
Enthält eine Antwort der KI zwei oder mehr offene Action-Cards, SHALL oberhalb dieser Karten eine Sammel-Leiste erscheinen, die Art und Anzahl zusammenfasst und einen Button „Alle N bestätigen“ anbietet. Einzelne Karten MUST weiterhin vorab individuell bearbeitbar oder verwerfbar bleiben; Auto-Approve gilt für Bündel-Aktionen nie.

#### Scenario: Alle Vorschläge eines Elternbriefs übernehmen
- **WHEN** die KI 2 Aufgaben und 1 Kalendertermin als offene Action-Cards vorschlägt und der Nutzer „Alle 3 bestätigen“ wählt
- **THEN** führt die App alle drei offenen Aktionen nacheinander aus und markiert jede erfolgreich übernommene Karte als „Übernommen“

#### Scenario: Teilweise verwerfen vor Sammel-Bestätigung
- **WHEN** der Nutzer eine von drei offenen Karten zuerst verwirft und danach auf „Alle 2 bestätigen“ klickt
- **THEN** werden nur die beiden verbliebenen offenen Karten ausgeführt; die verworfene Karte bleibt verworfen

#### Scenario: Hinweis auf externe Wirkung im Bündel
- **WHEN** mindestens eine offene Karte im Bündel nach außen wirkt (z. B. Kalendertermin) oder aus externem Inhalt stammt
- **THEN** zeigt die Sammel-Leiste sichtbar ein entsprechendes Warn-Badge, bevor der Nutzer bestätigt

#### Scenario: Teilfehler im Bündel
- **WHEN** bei „Alle N bestätigen“ eine Karte fehlschlägt (z. B. Notiz zwischenzeitlich geändert oder Google nicht erreichbar)
- **THEN** bleiben bereits übernommene Karten übernommen, die fehlgeschlagene Karte zeigt ihre konkrete Fehlermeldung und bleibt zur Einzelprüfung offen
