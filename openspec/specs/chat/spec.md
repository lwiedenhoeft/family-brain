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
Der Nutzer SHALL ein Foto (JPEG, PNG, WebP) oder ein PDF bis 10 MB an eine Nachricht hängen können. Die Datei wird im Ordner `uploads/` gespeichert und mit der Nachricht an die KI gesendet. Andere Dateitypen oder größere Dateien MUST abgelehnt werden.

#### Scenario: Elternbrief fotografiert
- **WHEN** der Nutzer ein Foto eines Elternbriefs anhängt und „Was steht da drin?“ sendet
- **THEN** liegt das Foto in `uploads/`
- **AND** die KI antwortet zum Inhalt des Fotos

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
