## MODIFIED Requirements

### Requirement: Dashboard
Das Dashboard SHALL den Nutzer mit Namen und Tageszeit begrüßen und oben eine Eingabezeile mit Mikrofon zeigen („Was steht an?“). Eine dort abgeschickte Eingabe MUST im Chat als Nachricht des Nutzers ankommen und dort nach den üblichen Freigabe-Regeln verarbeitet werden. Darunter zeigt das Dashboard offene Aufgaben in zwei Gruppen: „Überfällig“ (Fälligkeit vor heute) und „Heute fällig“. Aufgaben lassen sich dort direkt abhaken.

#### Scenario: Gruppen
- **WHEN** eine Aufgabe gestern und eine heute fällig ist
- **THEN** steht die erste unter „Überfällig“ und die zweite unter „Heute fällig“

#### Scenario: Aufgabe vom Dashboard
- **WHEN** der Nutzer auf dem Dashboard „Freitag Turnbeutel waschen“ eingibt und abschickt
- **THEN** öffnet sich der Chat mit dieser Nachricht
- **AND** die KI schlägt eine Aufgabe für Freitag vor, die nach den Freigabe-Regeln gespeichert wird

#### Scenario: Begrüßung
- **WHEN** das aktive Profil „Anna“ ist und es 8 Uhr morgens ist
- **THEN** beginnt das Dashboard mit „Guten Morgen, Anna“
