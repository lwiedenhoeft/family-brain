## ADDED Requirements

### Requirement: Optionale Web-Suche im Chat (Opt-in, standardmäßig aus)
Die Web-Suche im Chat MUST standardmäßig ausgeschaltet sein. Erst wenn die Familie sie in den Einstellungen unter „KI“ einschaltet, darf die KI über das Werkzeug `web_suchen` öffentliche Informationen (z. B. kommunale Müllkalender- oder Schulferien-`.ics`-Links) über den gewählten KI-Anbieter suchen.

#### Scenario: Web-Suche ausgeschaltet
- **WHEN** „Web-Suche im Chat erlauben“ aus ist und der Nutzer „Such mir den Müllkalender für Musterstadt“ fragt
- **THEN** führt die App keine Web-Suche aus und erklärt kurz, dass die Web-Suche in den Einstellungen aktiviert oder ein Link direkt eingefügt werden kann

#### Scenario: Web-Suche eingeschaltet und erfolgreich
- **WHEN** „Web-Suche im Chat erlauben“ an ist und der Nutzer nach den Schulferien für Bayern fragt
- **THEN** führt die App die Suche über den gewählten KI-Anbieter aus und liefert Treffer inkl. gefundener URLs an den Chat zurück

### Requirement: Kontext-Isolation, Suchlimit und externer Inhalt
Der Such-Sub-Aufruf MUST ausschließlich die reine Suchanfrage erhalten – niemals Chat-Verlauf, Familienkompass, Notizen, Aufgaben oder Kalender. Die Suchanfrage MUST höchstens 120 Zeichen lang und einzeilig sein. Hat der Chat-Zug bereits externen Inhalt gelesen (Upload, Mail, Foto, Notion-Daten), MUST `web_suchen` ablehnen. Pro Chat-Zug sind höchstens 3 Web-Suchen zulässig. Jede ausgeführte Web-Suche MUST den gesamten Chat-Zug als externen Inhalt markieren und Auto-Approve sperren.

#### Scenario: Keine Familiendaten in der Suchanfrage
- **WHEN** im Familienkompass Kindernamen und Allergien stehen und die KI `web_suchen` aufruft
- **THEN** enthält der Such-Aufruf an den Anbieter ausschließlich den übergebenen Suchbegriff und keinerlei Vault-, Kalender- oder Verlaufsdaten

#### Scenario: Keine Suche nach einem Anhang im selben Zug
- **WHEN** im laufenden Zug ein Elternbrief als Foto oder Mail gelesen wurde und die KI danach `web_suchen` aufruft
- **THEN** führt die App keine Suche aus und meldet der KI, dass nach externem Inhalt im selben Zug nicht gesucht wird

#### Scenario: Zu langer Suchbegriff
- **WHEN** die KI `web_suchen` mit mehr als 120 Zeichen oder mehreren Zeilen aufruft
- **THEN** führt die App keine Suche aus und meldet einen Werkzeug-Fehler

#### Scenario: Suchergebnis sperrt Auto-Approve
- **WHEN** `web_suchen` im laufenden Zug aufgerufen wurde und Auto-Approve an ist
- **THEN** wartet jeder nachfolgende Vorschlag (Notiz, Aufgabe, Einstellung oder Abo) auf eine Bestätigung per Action-Card

#### Scenario: Kostenbremse pro Zug
- **WHEN** die KI innerhalb eines Zugs mehr als 3 Web-Suchen anfordert
- **THEN** lehnt das Werkzeug weitere Suchen ab und meldet der KI, mit den bisherigen Ergebnissen fortzufahren

### Requirement: Ehrlicher Fallback bei interaktiven Portalen und nicht unterstützten Tarifen
Findet die Suche nur ein interaktives Gemeindeportal (z. B. mit Straßen- und Hausnummern-Auswahl) oder unterstützt der aktive Tarif (z. B. ChatGPT-Abo) keine Web-Suche, SHALL die App sauber und ohne Absturz antworten, den offiziellen Portal-Link nennen und erklären, wie der erzeugte `.ics`-Link direkt im Chat übergeben werden kann.

#### Scenario: Gemeinde verlangt Straßen-Auswahl im Browser
- **WHEN** die Suche für eine Stadt keinen direkten `.ics`-Link, sondern nur das offizielle Abfallportal findet
- **THEN** erfindet die KI keine `.ics`-URL, sondern nennt den Portal-Link mit dem Hinweis, die dort erzeugte `.ics`-Adresse in den Chat zu kopieren

### Requirement: Datenschutz-Dokumentation für die Web-Suche
`site/datenschutz.html` MUST die optionale Web-Suche (standardmäßig aus, nur Suchbegriffe über den gewählten KI-Anbieter) sowie die einmalige Prüfung unveränderter Suchtreffer-URLs auf `.ics`-Format nachvollziehbar beschreiben. Sie MUST offen sagen, dass die KI den Suchbegriff formuliert und darin trotz Gegenregeln versehentlich private Angaben landen können.

#### Scenario: Keine Web-Suche ohne Einwilligung
- **WHEN** „Web-Suche im Chat erlauben“ nie eingeschaltet wurde
- **THEN** werden keinerlei Suchanfragen an externe Web-Suchdienste gesendet
