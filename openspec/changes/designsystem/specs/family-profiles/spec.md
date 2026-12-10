# Spec Delta

## MODIFIED Requirements

### Requirement: Aktives Profil
Die Kopfzeile der Navigation SHALL eine direkt bedienbare Profil-Auswahl zeigen, die das aktuell aktive Profil in dessen Mitgliederfarbe eindeutig hervorhebt (ohne zusätzliche dekorative, nicht klickbare Avatare daneben). Das gewählte Profil bleibt über Neustarts erhalten und wird der KI bei jeder Nachricht mitgeteilt.

#### Scenario: Profil wechseln
- **WHEN** der Nutzer „Anna“ wählt und „Trag mir das ein“ schreibt
- **THEN** ist „Anna“ in der Kopfzeile sichtbar als aktives Profil markiert
- **AND** die KI weiß, dass Anna schreibt

#### Scenario: Neustart nach Profilwechsel
- **WHEN** der Nutzer ein Profil wählt und die App neu startet
- **THEN** ist dasselbe Profil nach dem Start weiterhin aktiv und visuell hervorgehoben
