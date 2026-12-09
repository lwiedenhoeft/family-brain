# weekly-briefing Specification

## Purpose
Gibt der Familie einmal pro Woche einen kompakten Überblick über Termine und Aufgaben, ohne dass jemand danach fragen muss.

## Requirements

### Requirement: Zeitpunkt
Das Wochenbriefing SHALL zum eingestellten Wochentag und zur eingestellten Uhrzeit entstehen (Standard: Sonntag 18:00, Systemzeitzone). Wochentag und Uhrzeit sind in den Einstellungen änderbar.

#### Scenario: Pünktlich
- **WHEN** die App am Sonntag um 18:00 läuft
- **THEN** entsteht ein neues Briefing

### Requirement: Nachholen
War die App zum geplanten Zeitpunkt nicht aktiv, SHALL sie das Briefing beim nächsten Start nachholen – höchstens eines, nicht für jede verpasste Woche.

#### Scenario: Rechner war aus
- **WHEN** der Rechner am Sonntag aus war und am Montag startet
- **THEN** entsteht beim Start genau ein Briefing

#### Scenario: Schon erledigt
- **WHEN** das Briefing dieser Woche bereits erstellt wurde und die App neu startet
- **THEN** entsteht kein weiteres

### Requirement: Inhalt
Das Briefing SHALL Termine der nächsten 7 Tage aus den ausgewählten Kalendern sowie überfällige und in den nächsten 7 Tagen fällige Aufgaben berücksichtigen und daraus eine kurze deutsche Zusammenfassung mit Hinweisen auf Engpässe erstellen.

#### Scenario: Ohne Kalender
- **WHEN** kein Google-Kalender verbunden ist
- **THEN** beruht das Briefing nur auf den Aufgaben und erwähnt das

### Requirement: Anzeige
Das neueste nicht abgehakte Briefing SHALL als Karte oben auf dem Dashboard erscheinen; „Gelesen“ blendet es aus. Schlägt die Erstellung fehl, zeigt die Karte die Fehlerkategorie und einen Button „Jetzt erstellen“.

#### Scenario: Abhaken
- **WHEN** der Nutzer „Gelesen“ wählt
- **THEN** verschwindet die Karte bis zum nächsten Briefing
