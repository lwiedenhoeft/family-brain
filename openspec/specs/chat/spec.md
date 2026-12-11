# chat Specification

## Purpose
Ermöglicht der Familie, in normaler Sprache mit dem Family Brain zu sprechen, Fragen zum Familienwissen zu stellen und Dokumente wie Elternbriefe anzuhängen.

## Requirements

### Requirement: Nachricht senden und Antwort erhalten
Der Bereich „Chat“ SHALL Nachrichten an den aktiven KI-Anbieter senden und die Antwort im Verlauf anzeigen. Während die KI arbeitet, zeigt die App einen Hinweis und sperrt das Senden.

#### Scenario: Frage stellen
- **WHEN** der Nutzer „Welche Schuhgröße hat Lena?“ sendet
- **THEN** erscheint die Nachricht im Verlauf und danach die Antwort der KI

### Requirement: Antworten aus dem Familienwissen
Die KI SHALL das Familienwissen ohne Rückfrage durchsuchen und lesen dürfen, um Fragen zu beantworten. Sie MUST dabei nur relevante Notizen laden, nicht den ganzen Vault.

#### Scenario: Wissen nachschlagen
- **WHEN** eine Notiz „Lena trägt Größe 32“ existiert und der Nutzer nach Lenas Schuhgröße fragt
- **THEN** sucht die KI im Wissen und antwortet auf Basis dieser Notiz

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

### Requirement: Kein dauerhafter Chatverlauf
Die App SHALL den Chatverlauf nicht dauerhaft speichern. Dauerhaftes Wissen entsteht ausschließlich über bestätigte Aktionen.

#### Scenario: Neustart
- **WHEN** die App neu gestartet wird
- **THEN** ist der Chat leer

### Requirement: Fehler im Chat
Schlägt ein KI-Aufruf fehl, SHALL der Chat die deutsche Meldung der Fehlerkategorie mit dem Button „Zu den Einstellungen“ zeigen; die Nachricht des Nutzers bleibt im Eingabefeld erhalten.

#### Scenario: Kein Key
- **WHEN** für den aktiven Anbieter kein Key gespeichert ist und der Nutzer eine Nachricht sendet
- **THEN** zeigt der Chat „Für den gewählten KI-Anbieter ist kein Key gespeichert“ mit Button „Zu den Einstellungen“

### Requirement: Merken heißt Wissen
Bittet der Nutzer die KI, sich etwas zu merken oder zu notieren („Merk dir …“, „Notier dir …“), SHALL die KI eine Notiz im Familienwissen vorschlagen (bzw. eine bestehende ergänzen), keine Aufgabe. Eine Aufgabe schlägt sie nur vor, wenn etwas zu erledigen ist. Nach jeder ausgeführten oder vorgeschlagenen Änderung MUST die Antwort der KI den Speicherort in Alltagssprache nennen („im Wissen“, „bei den Aufgaben“).

#### Scenario: Fakt merken
- **WHEN** der Nutzer schreibt „Merk dir: Lena hat Schuhgröße 32“
- **THEN** schlägt die KI eine Notiz im Wissen vor und keine Aufgabe
- **AND** ihre Antwort sagt, dass es im Wissen gespeichert wird

#### Scenario: Erinnerung
- **WHEN** der Nutzer schreibt „Erinner mich Freitag an den Turnbeutel“
- **THEN** schlägt die KI eine Aufgabe für Freitag vor
- **AND** ihre Antwort sagt, dass es bei den Aufgaben steht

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
