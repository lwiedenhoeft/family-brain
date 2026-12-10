## MODIFIED Requirements

### Requirement: Schrittfolge
Der Assistent SHALL die Schritte „Willkommen“, „KI-Anbieter“, „Google-Kalender“, „Fehlerberichte“ und „Fertig“ in dieser Reihenfolge mit Fortschrittsanzeige zeigen. Ein Zurück zum vorherigen Schritt MUST möglich sein. Der Schritt „Google-Kalender“ ist optional und kann mit „Später“ übersprungen werden.

#### Scenario: Weiter ohne gültigen Key
- **WHEN** im Schritt „KI-Anbieter“ weder ein Key erfolgreich getestet und gespeichert noch eine ChatGPT-Anmeldung erfolgreich geprüft wurde
- **THEN** ist „Weiter“ nicht möglich

#### Scenario: Weiter mit ChatGPT-Abo
- **WHEN** im Schritt „KI-Anbieter“ die ChatGPT-Anmeldung gelungen und das Abo geprüft ist
- **THEN** ist „Weiter“ möglich, ohne dass ein Key eingegeben wurde

#### Scenario: Zurück
- **WHEN** der Nutzer im Schritt „Fehlerberichte“ „Zurück“ wählt
- **THEN** erscheint wieder „Google-Kalender“

#### Scenario: Kalender überspringen
- **WHEN** der Nutzer im Schritt „Google-Kalender“ „Später“ wählt
- **THEN** erscheint „Fehlerberichte“, ohne dass eine Verbindung besteht

### Requirement: Anleitung zum Key
Im Schritt „KI-Anbieter“ SHALL die App für den gewählten Anbieter eine kurze deutsche Schritt-für-Schritt-Anleitung mit Link zur Key-Seite des Anbieters zeigen. Der Link öffnet im Standard-Browser. Für das ChatGPT-Abo SHALL die Anleitung stattdessen den Ablauf der Anmeldung im Browser erklären.

#### Scenario: Gemini gewählt
- **WHEN** Gemini gewählt ist
- **THEN** zeigt die Anleitung einen Link zu Google AI Studio und den Hinweis, dass der Key kostenlos ist

#### Scenario: ChatGPT-Abo gewählt
- **WHEN** das ChatGPT-Abo gewählt ist
- **THEN** erklärt die Anleitung, dass sich der Browser öffnet, man sich dort mit dem ChatGPT-Konto anmeldet, der Nutzung zustimmt und danach zu Family Brain zurückkehrt
- **AND** sie nennt, dass Spracheingabe mit dem ChatGPT-Abo nicht verfügbar ist
