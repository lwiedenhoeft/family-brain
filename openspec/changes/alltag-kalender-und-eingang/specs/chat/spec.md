## MODIFIED Requirements

### Requirement: Anhänge
Der Nutzer SHALL ein Foto (JPEG, PNG, WebP), ein PDF oder eine E-Mail-Datei (`.eml`) bis 10 MB an eine Nachricht hängen können. Die Datei wird im Ordner `uploads/` gespeichert; Fotos und PDFs gehen als Anhang, `.eml`-Dateien als bereinigter Klartext (Betreff, Absender, Datum, Textkörper) an die KI. Andere Dateitypen oder größere Dateien MUST abgelehnt werden.

#### Scenario: Elternbrief fotografiert
- **WHEN** der Nutzer ein Foto eines Elternbriefs anhängt und „Was steht da drin?“ sendet
- **THEN** liegt das Foto in `uploads/`
- **AND** die KI antwortet zum Inhalt des Fotos

#### Scenario: Gespeicherte Schul-Mail anhängen
- **WHEN** der Nutzer eine `.eml`-Datei mit Textinhalt anhängt und sendet
- **THEN** speichert die App die Originaldatei lokal in `uploads/`, übergibt der KI nur bereinigten Text und Metadaten (ohne ausführbares HTML) und behandelt den gesamten Zug als externen Inhalt

#### Scenario: Falscher Dateityp
- **WHEN** der Nutzer eine `.exe`-Datei oder eine Datei über 10 MB anhängen will
- **THEN** zeigt die App eine deutsche Fehlermeldung und sendet nichts

## ADDED Requirements

### Requirement: Globales Hineinziehen und Einfügen
Der Nutzer SHALL Fotos, PDFs und `.eml`-Dateien per Drag-and-Drop auf das App-Fenster (Dashboard oder Chat) ziehen oder Screenshots per Zwischenablage (`Strg+V`) in die Eingabezeile von Dashboard oder Chat einfügen können. Vom Dashboard aus wechselt die App direkt in den Chat mit dem bereits angehängten Dokument.

#### Scenario: Elternbrief aufs Dashboard ziehen
- **WHEN** der Nutzer auf dem Dashboard eine PDF-Datei auf das Fenster zieht und loslässt
- **THEN** hebt ein ruhiger Rahmen die Ablagefläche hervor, die Datei wird gespeichert und die App öffnet den Chat mit diesem Anhang und einem vorbereiteten Auswertungshinweis

#### Scenario: WhatsApp-Screenshot einfügen
- **WHEN** der Nutzer einen Screenshot in der Zwischenablage hat und in der Chat- oder Dashboard-Eingabe `Strg+V` drückt
- **THEN** wird das Bild als Anhang übernommen und in der Anhang-Leiste angezeigt

### Requirement: Gebündelte Elternbrief-Auswertung
Bei hochgeladenen Dokumenten, Fotos oder E-Mails SHALL ein spezialisierter Elternbrief-Skill die KI anleiten, alle enthaltenen Termine, Aufgaben (inkl. Vorbereitungs-Aufgaben) und dauerhaft wichtigen Fakten in einem Durchgang strukturiert als Vorschläge zu erfassen und klar zusammenzufassen.

#### Scenario: Elternbrief mit Termin und Mitbringsel
- **WHEN** der Nutzer einen Elternbrief hochlädt, der einen Ausflug am Freitag um 8:30 Uhr und „Bitte 5 € und Regenjacke bis Donnerstag mitgeben“ nennt
- **THEN** schlägt die KI gebündelt den Termin und die Vorbereitungs-Aufgabe als bestätigungspflichtige Action-Cards vor
