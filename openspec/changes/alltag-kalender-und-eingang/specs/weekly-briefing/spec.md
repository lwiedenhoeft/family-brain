## MODIFIED Requirements

### Requirement: Inhalt
Das Briefing SHALL Termine der nächsten 7 Tage aus den ausgewählten Google-Kalendern und aktiven `.ics`-Abos sowie überfällige und in den nächsten 7 Tagen fällige Aufgaben berücksichtigen und daraus eine kurze deutsche Zusammenfassung mit Hinweisen auf Engpässe erstellen.

#### Scenario: Ohne Kalender
- **WHEN** weder ein Google-Kalender noch ein `.ics`-Abo aktiv ist
- **THEN** beruht das Briefing nur auf den Aufgaben und erwähnt das

#### Scenario: Ohne Google-Kalender aber mit Feed
- **WHEN** kein Google-Kalender verbunden ist, aber ein aktives `.ics`-Abo existiert
- **THEN** berücksichtigt das Briefing die Feed-Termine und erwähnt, dass kein Google-Kalender verbunden ist

## ADDED Requirements

### Requirement: Vorlauf-Radar im Briefing
Das Wochenbriefing SHALL zusätzlich Termine (Google-Kalender und `.ics`-Abos) und fällige Aufgaben im Zeitraum von 8 bis 45 Tagen im Voraus sowie datierte Hinweise aus dem Familienkompass prüfen und bei Bedarf höchstens drei relevante Vorlauf-Ereignisse im Abschnitt `## Bald im Blick` nennen.

#### Scenario: Geburtstag in drei Wochen
- **WHEN** in 21 Tagen ein Kindergeburtstag im Kalender oder im Familienkompass steht
- **THEN** enthält das Briefing einen Abschnitt `## Bald im Blick` mit einem knappen Vorlauf-Hinweis

#### Scenario: Nichts mit Vorlauf
- **WHEN** im Zeitraum 8 bis 45 Tage keine relevanten Termine oder Aufgaben vorliegen
- **THEN** lässt das Briefing den Abschnitt `## Bald im Blick` weg
