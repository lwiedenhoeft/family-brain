# Spec Delta

## MODIFIED Requirements

### Requirement: Keine fremden Inhalte im Fenster
Das Hauptfenster SHALL ausschließlich die mitgelieferte Oberfläche anzeigen. Navigationen zu anderen Adressen und das Öffnen neuer Fenster MUST blockiert werden. https-Adressen öffnen erst nach Bestätigung durch den Nutzer in einem Dialog im Standard-Browser, damit weder Links noch Skripte unbemerkt Daten an den Browser übergeben.

#### Scenario: Externer Link
- **WHEN** der Nutzer auf einen https-Link klickt
- **THEN** fragt die App „Diese Seite im Browser öffnen?“ mit der Zieladresse
- **AND** erst nach Bestätigung öffnet sich der Link im Standard-Browser
- **AND** das Hauptfenster bleibt unverändert

#### Scenario: Öffnen abgelehnt
- **WHEN** der Nutzer den Dialog abbricht
- **THEN** wird nichts geöffnet

#### Scenario: Navigation umgeleitet
- **WHEN** Inhalte im Fenster versuchen, zu einer fremden Adresse zu navigieren
- **THEN** wird die Navigation blockiert

#### Scenario: Unsicheres Link-Schema
- **WHEN** ein Link ein anderes Schema als https verwendet (z. B. `file:` oder `javascript:`)
- **THEN** wird er weder im Fenster noch extern geöffnet
