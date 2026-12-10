# Spec Delta

## MODIFIED Requirements

### Requirement: Vorschläge als Action-Cards
Will die KI eine Notiz anlegen oder ändern, SHALL die App statt der Änderung eine Action-Card im Chat zeigen, mit Beschreibung, gut lesbar formatiertem vorgeschlagenem Inhalt (Fließtext statt technischem Code-Block) und den Buttons „Bestätigen“, „Bearbeiten“ und „Verwerfen“. Abgeschlossene oder verworfene Vorschläge SHALL ihren Zustand über ein klar erkennbares Status-Badge anzeigen.

#### Scenario: Bestätigen
- **WHEN** die KI vorschlägt, „Kinderärztin: Dr. Yilmaz“ in eine Notiz zu schreiben, und der Nutzer „Bestätigen“ wählt
- **THEN** wird die Notiz geschrieben, mit der Quelle „KI“ in der Historie
- **AND** die Card zeigt ein Erfolgs-Badge mit dem Text „Übernommen“

#### Scenario: Verwerfen
- **WHEN** der Nutzer „Verwerfen“ wählt
- **THEN** wird nichts geschrieben und die Card zeigt ein neutrales Badge mit dem Text „Verworfen“

#### Scenario: Bearbeiten
- **WHEN** der Nutzer „Bearbeiten“ wählt, den Inhalt ändert und bestätigt
- **THEN** wird der geänderte Inhalt geschrieben

## ADDED Requirements

### Requirement: Sichtbare Kennzeichnung zwingender Bestätigung
Action-Cards für nach außen wirkende Aktionen (z. B. Google-Kalender) oder aus externen Inhalten abgeleitete Vorschläge (z. B. angehängtes Foto/PDF oder gelesene Kalender-/Notion-Daten) SHALL direkt auf der Karte sichtbar kennzeichnen, warum eine Bestätigung erforderlich ist.

#### Scenario: Nach außen wirkender Kalendertermin
- **WHEN** die KI einen neuen Google-Kalendertermin vorschlägt
- **THEN** zeigt die Action-Card einen hervorgehobenen Hinweis „Wirkt nach außen – Bestätigung nötig“

#### Scenario: Vorschlag aus Anhang oder externem Inhalt
- **WHEN** die KI nach einem Foto- oder PDF-Upload (oder nach dem Lesen externer Inhalte) eine lokale Notiz oder Aufgabe vorschlägt
- **THEN** zeigt die Action-Card einen hervorgehobenen Hinweis „Aus externem Inhalt – Bestätigung nötig“
