## ADDED Requirements

### Requirement: Opt-in-Schalter für Web-Suche im Chat
In der Einstellungskarte „KI & Modelle“ SHALL ein standardmäßig ausgeschalteter Schalter „Web-Suche im Chat erlauben“ erscheinen. Daneben erklärt ein kurzer deutscher Hinweis, dass Suchanfragen über den gewählten KI-Anbieter laufen, je nach Anbieter kleine Zusatzkosten entstehen können und persönliche Familiendaten nicht mitgesendet werden.

#### Scenario: Standardzustand nach Start
- **WHEN** die App ohne Änderung an dieser Option startet
- **THEN** ist „Web-Suche im Chat erlauben“ ausgeschaltet

#### Scenario: Web-Suche dauerhaft aktivieren
- **WHEN** der Nutzer „Web-Suche im Chat erlauben“ einschaltet und die App neu startet
- **THEN** bleibt die Einstellung aktiv
