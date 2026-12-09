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
Die Navigation SHALL eine Profil-Auswahl zeigen. Das gewählte Profil bleibt über Neustarts erhalten und wird der KI bei jeder Nachricht mitgeteilt.

#### Scenario: Profil wechseln
- **WHEN** der Nutzer „Anna“ wählt und „Trag mir das ein“ schreibt
- **THEN** weiß die KI, dass Anna schreibt
