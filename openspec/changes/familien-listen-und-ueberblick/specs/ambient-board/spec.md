## ADDED Requirements

### Requirement: Tafel-Modus ein- und ausschalten
Die App SHALL einen Vollbild-„Tafel-Modus“ bieten, der über ein Icon in der Kopfzeile oder die Taste `F11` gestartet und per `Esc` oder den Button „Tafel schließen“ beendet wird.

#### Scenario: Tafel-Modus starten und verlassen
- **WHEN** der Nutzer in der Kopfzeile „Tafel-Modus“ wählt
- **THEN** wechselt die App in die ruhige Vollbild-Tafelansicht ohne linke Navigationsleiste
- **AND** ein Druck auf `Esc` stellt die normale Ansicht wieder her

### Requirement: Lesbare Küchenansicht mit automatischer Aktualisierung
Der Tafel-Modus SHALL in großer, ruhiger Typografie Uhrzeit und Datum, die Termine der nächsten 7 Tage, überfällige und heute fällige Aufgaben sowie ein aktives Wochenbriefing anzeigen (und falls geplant, das heutige Essen). Bearbeitungs-, Lösch- und Chat-Eingaben MUST ausgeblendet sein; Inhalte aktualisieren sich selbstständig im Hintergrund.

#### Scenario: Ruhige Anzeige ohne Schreibkontrollen
- **WHEN** der Tafel-Modus aktiv ist
- **THEN** sind Wochenkalender, fällige Aufgaben, Uhrzeit und ggf. Briefing aus Entfernung lesbar
- **AND** es sind weder Chat-Eingabefeld noch Lösch- oder Einstellungsbuttons sichtbar

#### Scenario: Automatische Aktualisierung
- **WHEN** der Tafel-Modus länger als eine Minute offen bleibt und sich der Tag oder der Aufgabenstand ändert
- **THEN** aktualisiert die Ansicht Uhrzeit, Termine und Aufgaben selbstständig ohne manuelles Neuladen

### Requirement: Ruhige Abend-Darstellung gegen Bildschirm-Unruhe
Im Tafel-Modus SHALL ein ruhiger Umschalter „Abend-Ruhe“ (optional automatisch ab 20 Uhr) in eine gedämpfte, kontrastarme Ansicht wechseln, die nur noch Uhrzeit, den morgigen Überblick und keine roten Warn-Badges zeigt, damit ein Küchenbildschirm abends nicht nach unerledigter Hausarbeit drängt.

#### Scenario: Abend-Ruhe aktivieren
- **WHEN** im Tafel-Modus „Abend-Ruhe“ aktiv ist
- **THEN** wechselt die Tafel in eine gedämpfte Darstellung ohne rote Überfällig-Hinweise und zeigt ruhig den Blick auf morgen
