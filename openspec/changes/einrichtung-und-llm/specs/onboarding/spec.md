# Spec Delta

## Purpose

Führt eine Familie beim ersten Start ohne Vorwissen durch die nötigen Einstellungen, damit die App danach sofort nutzbar ist.

## ADDED Requirements

### Requirement: Einrichtung beim ersten Start
Solange die Einrichtung nicht abgeschlossen ist, SHALL die App beim Start den Einrichtungs-Assistenten statt der normalen Navigation zeigen.

#### Scenario: Erster Start
- **WHEN** die App zum ersten Mal startet
- **THEN** erscheint der Assistent mit dem Schritt „Willkommen“

#### Scenario: Abgebrochene Einrichtung
- **WHEN** die App während der Einrichtung geschlossen und neu gestartet wird
- **THEN** erscheint der Assistent erneut

#### Scenario: Abgeschlossene Einrichtung
- **WHEN** die Einrichtung abgeschlossen wurde und die App neu startet
- **THEN** erscheint direkt das Dashboard

### Requirement: Schrittfolge
Der Assistent SHALL die Schritte „Willkommen“, „KI-Anbieter“, „Fehlerberichte“ und „Fertig“ in dieser Reihenfolge mit Fortschrittsanzeige zeigen. Ein Zurück zum vorherigen Schritt MUST möglich sein.

#### Scenario: Weiter ohne gültigen Key
- **WHEN** im Schritt „KI-Anbieter“ noch kein Key erfolgreich getestet und gespeichert wurde
- **THEN** ist „Weiter“ nicht möglich

#### Scenario: Zurück
- **WHEN** der Nutzer im Schritt „Fehlerberichte“ „Zurück“ wählt
- **THEN** erscheint wieder „KI-Anbieter“ mit dem gewählten Anbieter

### Requirement: Anleitung zum Key
Im Schritt „KI-Anbieter“ SHALL die App für den gewählten Anbieter eine kurze deutsche Schritt-für-Schritt-Anleitung mit Link zur Key-Seite des Anbieters zeigen. Der Link öffnet im Standard-Browser.

#### Scenario: Gemini gewählt
- **WHEN** Gemini gewählt ist
- **THEN** zeigt die Anleitung einen Link zu Google AI Studio und den Hinweis, dass der Key kostenlos ist
