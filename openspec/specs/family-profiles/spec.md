# family-profiles Specification

## Purpose
Lässt die App wissen, welches Familienmitglied gerade schreibt, damit Antworten und Zuständigkeiten zur richtigen Person passen.

## Requirements

### Requirement: Profile
Die App SHALL drei Profile anbieten: zwei Elternteile und „Gemeinsam“. Die Namen der Elternteile MUST in den Einstellungen änderbar sein (Standard: „Elternteil A“, „Elternteil B“).

#### Scenario: Namen ändern
- **WHEN** der Nutzer in den Einstellungen „Elternteil A“ in „Anna“ umbenennt
- **THEN** zeigt die Profil-Auswahl „Anna“

### Requirement: Aktives Profil
Die Kopfzeile der Navigation SHALL eine direkt bedienbare Profil-Auswahl zeigen, die das aktuell aktive Profil in dessen Mitgliederfarbe eindeutig hervorhebt (ohne zusätzliche dekorative, nicht klickbare Avatare daneben). Das gewählte Profil bleibt über Neustarts erhalten und wird der KI bei jeder Nachricht mitgeteilt.

#### Scenario: Profil wechseln
- **WHEN** der Nutzer „Anna“ wählt und „Trag mir das ein“ schreibt
- **THEN** ist „Anna“ in der Kopfzeile sichtbar als aktives Profil markiert
- **AND** die KI weiß, dass Anna schreibt

#### Scenario: Neustart nach Profilwechsel
- **WHEN** der Nutzer ein Profil wählt und die App neu startet
- **THEN** ist dasselbe Profil nach dem Start weiterhin aktiv und visuell hervorgehoben
