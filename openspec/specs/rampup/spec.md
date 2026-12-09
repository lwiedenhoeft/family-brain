# rampup Specification

## Purpose
Lernt die Familie in kurzen Interview-Etappen kennen und hält das Ergebnis im Familienkompass fest, damit die KI von Anfang an passend antwortet.

## Requirements

### Requirement: Module mit Fortschritt
Der Bereich „Kennenlernen“ SHALL die fünf Module „Familie & Profile“, „Wochenrhythmus & Engpässe“, „Essen & Haushalt“, „Werte & Spielregeln“ und „Kalender & Briefing“ mit Status (offen/erledigt) und einer Fortschrittsanzeige zeigen. Jedes Modul ist jederzeit startbar, auch erneut.

#### Scenario: Fortschritt
- **WHEN** zwei Module erledigt sind
- **THEN** zeigt die Fortschrittsanzeige „2 von 5“

### Requirement: Interview je Modul
Ein gestartetes Modul SHALL ein Gespräch mit der KI sein, die wenige gezielte Fragen zum Modulthema stellt. Am Ende MUST die KI eine Ergänzung des Familienkompasses als Action-Card vorschlagen; diese erfordert immer eine Bestätigung, auch wenn Auto-Approve an ist.

#### Scenario: Modul abschließen
- **WHEN** die KI genug weiß und die Zusammenfassung vorschlägt und der Nutzer bestätigt
- **THEN** enthält der Familienkompass den neuen Abschnitt
- **AND** das Modul ist als erledigt markiert

#### Scenario: Pausieren
- **WHEN** der Nutzer ein Modul verlässt, ohne zu bestätigen
- **THEN** bleibt das Modul offen und der Familienkompass unverändert

### Requirement: Einstieg nach der Einrichtung
Nach Abschluss des Einrichtungs-Assistenten SHALL die App einmalig den Bereich „Kennenlernen“ öffnen.

#### Scenario: Erster Start nach Einrichtung
- **WHEN** der Nutzer den Assistenten mit „Los geht’s“ beendet
- **THEN** erscheint „Kennenlernen“
