## ADDED Requirements

### Requirement: App-Auswahl mit ehrlicher Funktionsübersicht
Der Einrichtungs-Assistent für den mobilen Zugriff SHALL zu Beginn eine Auswahl zwischen **Claude**, **ChatGPT (OpenAI)** und **Gemini (Google)** anbieten und je App verständlich und ohne falsche Versprechen erklären, was unterwegs funktioniert. Claude ist als „Empfohlen“ markiert; bei Gemini erklärt die App transparent, dass Termine direkt in Gemini laufen und Aufgaben über die Notion-App (oder ergänzend Claude) genutzt werden.

#### Scenario: Claude wählen
- **WHEN** der Nutzer im Assistenten „Claude“ auswählt
- **THEN** zeigt der Assistent an, dass Aufgaben lesen, anlegen und abhaken sowie Kalender-Abfragen über die eingebauten Connectoren ohne API-Key funktionieren

#### Scenario: Gemini wählen
- **WHEN** der Nutzer im Assistenten „Gemini“ auswählt
- **THEN** erklärt der Assistent klar, dass Gemini Termine über Google Calendar liest und Aufgaben unterwegs per Direkt-Link in der Notion-App (oder ergänzend über Claude) verwaltet werden

### Requirement: Opt-in-Einwilligung und einfache Notion-Verbindung
Mobiler Zugriff MUST standardmäßig aus bleiben und erst nach ausdrücklicher Bestätigung des Datenschutz- und Feld-Hinweises aktiviert werden. Vor der Anmeldung bietet der Assistent einen direkten Link zum kostenlosen Notion-Konto; nach erfolgreicher Anmeldung legt die App die Datenbank „Family Brain – Aufgaben“ an und merkt sich deren geprüfte Notion-URL.

#### Scenario: Noch kein Notion-Konto vorhanden
- **WHEN** der Nutzer im Schritt „Notion verbinden“ auf „Kostenloses Notion-Konto anlegen“ klickt
- **THEN** öffnet sich die offizielle Notion-Registrierungsseite im Standard-Browser, während der Assistent auf die Anmeldung bereit bleibt

#### Scenario: Ohne Einverständnis kein Verbinden
- **WHEN** der Nutzer die Datenschutz-Checkbox nicht angehakt hat
- **THEN** bleibt „Mit Notion verbinden“ deaktiviert und keine Daten verlassen den Rechner

### Requirement: App-spezifische Handy-Anleitung mit lokalem QR-Code
Nach erfolgreicher Notion-Verbindung SHALL der Assistent genau die 2 bis 3 nötigen Schritte für die gewählte Handy-App anzeigen, ergänzt um lokal erzeugte SVG-QR-Codes (ohne externe Netzwerk-Aufrufe) zum schnellen Öffnen auf dem Smartphone.

#### Scenario: QR-Code ohne Internet-Dienst
- **WHEN** der Assistent Schritt 3 („Handy verbinden“) anzeigt
- **THEN** rendert die App den QR-Code vollständig lokal als SVG ohne externe Bild- oder Skript-Anfragen

#### Scenario: App nachträglich wechseln
- **WHEN** ein zweites Elternteil eine andere Handy-App nutzt (z. B. ChatGPT statt Claude) und die Einrichtungs-Hilfe erneut öffnet
- **THEN** lässt sich die angezeigte Anleitung direkt auf die andere App umschalten, ohne Notion neu zu verbinden

### Requirement: Personalisierte 1-Klick-Anweisung und Teilen für das zweite Elternteil
Der Assistent SHALL eine personalisierte, mit einem Klick kopierbare Kurz-Anweisung (mit Datenbankname, echten Elternnamen und dem Hinweis, Änderungen immer einzeln zu bestätigen) bereitstellen sowie einen direkten Button „Datenbank in Notion zum Teilen öffnen“, der ausschließlich die geprüfte Notion-URL im Standard-Browser öffnet.

#### Scenario: Personalisierte Anweisung kopieren
- **WHEN** die Eltern „Anna“ und „Ben“ heißen und der Nutzer auf „Anweisung kopieren“ klickt
- **THEN** enthält der kopierte Text „Family Brain – Aufgaben“, die Namen „Anna“, „Ben“ und „Gemeinsam“ sowie die Regel, vor Schreibzugriffen zu fragen

#### Scenario: Datenbank zum Teilen öffnen
- **WHEN** der Nutzer „Datenbank in Notion zum Teilen öffnen“ wählt
- **THEN** öffnet die App die gespeicherte, auf offizielle Notion-Domains geprüfte Datenbank-URL im Standard-Browser

### Requirement: Live-Funktionsprüfung und dezenter Einstieg
Im letzten Schritt SHALL der Assistent eine konkrete Beispiel-Frage fürs Handy nennen und mit „Jetzt prüfen“ den Abgleich anstoßen, um eine neu vom Handy angelegte Aufgabe sofort als erfolgreiche Verbindung zu bestätigen; der Schritt ist jederzeit mit „Fertig“ überspringbar. Solange mobiler Zugriff aus ist, zeigt der Bereich „Aufgaben“ einen ruhigen, dauerhaft ausblendbaren Hinweis mit Link zum Assistenten.

#### Scenario: Erfolgreicher Live-Test vom Handy
- **WHEN** der Nutzer über das Handy eine Testaufgabe in Notion anlegt und im Assistenten „Jetzt prüfen“ wählt
- **THEN** erkennt der Abgleich die neue Aufgabe und der Assistent bestätigt sichtbar, dass die Verbindung vom Handy funktioniert

#### Scenario: Hinweis unter Aufgaben ausblenden
- **WHEN** mobiler Zugriff aus ist und der Nutzer den Hinweis unter „Aufgaben“ ausblendet
- **THEN** erscheint der Hinweis künftig nicht mehr, während der Assistent in den Einstellungen weiterhin erreichbar bleibt

### Requirement: Sicherheits- und Datenschutz-Invarianten bleiben unverändert
Externe Links aus dem Assistenten MUST auf eine feste Positivliste offizieller Domains (`notion.so`, `app.notion.com`, `claude.ai`, `chatgpt.com`, `gemini.google.com`) begrenzt sein. Alle aus Notion zurückgelesenen Aufgaben (auch Testaufgaben) MUST weiterhin als externe Inhalte behandelt werden; `site/datenschutz.html` beschreibt die genannten Handy-Wege zutreffend.

#### Scenario: Fremde URL in Notion-Antwort abgelehnt
- **WHEN** eine unerwartete oder nicht zu Notion gehörende Datenbank-URL gemeldet wird
- **THEN** speichert und öffnet die App diese URL nicht
