# crash-reporting Specification

## Purpose
Erlaubt Familien, freiwillig anonyme Absturzberichte zu senden, ohne dass persönliche Inhalte den Rechner verlassen.

## Requirements

### Requirement: Opt-in, standardmäßig aus
Absturzberichte SHALL nur gesendet werden, wenn der Nutzer aktiv zugestimmt hat. Ohne Zustimmung MUST die App keine Verbindung zum Berichtsdienst aufbauen.

#### Scenario: Keine Zustimmung
- **WHEN** der Nutzer im Schritt „Fehlerberichte“ nichts ankreuzt
- **THEN** ist der Schalter aus und es wird nichts gesendet

#### Scenario: Zustimmung widerrufen
- **WHEN** der Nutzer den Schalter in den Einstellungen ausschaltet
- **THEN** werden ab dem nächsten Start keine Berichte mehr gesendet

### Requirement: Nur technische Absturzdaten
Ein Bericht SHALL nur Fehlertyp, Stacktrace, App-Version, Betriebssystem und den Namen des aktiven LLM-Anbieters enthalten. Dateipfade MUST so gekürzt werden, dass kein Benutzername enthalten ist; Fehlermeldungstexte, Chat-, Vault- und Kalenderinhalte MUST entfernt werden.

#### Scenario: Pfad mit Benutzername
- **WHEN** ein Stacktrace den Pfad `C:\Users\Anna\AppData\...` enthält
- **THEN** enthält der gesendete Bericht `Anna` nicht

#### Scenario: Fehlermeldung mit Inhalt
- **WHEN** die Fehlermeldung Text aus einer Notiz enthält
- **THEN** enthält der gesendete Bericht diesen Text nicht

### Requirement: Datenschutz-Hinweis
Der Schritt „Fehlerberichte“ SHALL in einfachen deutschen Worten erklären, was gesendet wird, was nicht, und wohin (Sentry, EU-Rechenzentrum).

#### Scenario: Hinweis sichtbar
- **WHEN** der Schritt „Fehlerberichte“ erscheint
- **THEN** sind diese drei Punkte sichtbar, bevor der Nutzer zustimmt
