## ADDED Requirements

### Requirement: Standardmäßig aus und rein lokal gebunden
Der lokale MCP-Server SHALL standardmäßig deaktiviert sein. Wird er vom Nutzer aktiviert, MUST er ausschließlich an `127.0.0.1` gebunden sein und niemals im lokalen Netzwerk oder Internet lauschen.

#### Scenario: Standardzustand nach Installation
- **WHEN** die App frisch eingerichtet wurde
- **THEN** läuft kein MCP-Server und kein lokaler Port ist geöffnet

#### Scenario: Aktivierung bindet nur an Loopback
- **WHEN** der Nutzer den lokalen MCP-Zugang in den Einstellungen einschaltet
- **THEN** startet der Server ausschließlich auf `127.0.0.1` und zeigt die lokale Adresse in den Einstellungen

### Requirement: Authentifizierung und Browser-Schutz
Jede Anfrage an den lokalen MCP-Server MUST ein gültiges, in `safeStorage` erzeugtes Bearer-Token im `Authorization`-Header tragen. Anfragen ohne Token, mit ungültigem Token, mit fremdem `Host`-Header oder mit gesetztem `Origin`-Header MUST abgelehnt werden; das Token darf nie an den Renderer oder ins Log gelangen.

#### Scenario: Anfrage ohne gültiges Token
- **WHEN** ein Client eine Anfrage ohne oder mit falschem Bearer-Token sendet
- **THEN** antwortet der Server mit HTTP 401 und gibt keine Daten preis

#### Scenario: Cross-Origin-Zugriff aus einem Browser
- **WHEN** eine Anfrage einen `Origin`-Header (z. B. `https://example.org`) mitführt
- **THEN** lehnt der Server die Anfrage mit HTTP 403 ab

#### Scenario: Zugangsschlüssel erneuern
- **WHEN** der Nutzer „Zugangsschlüssel erneuern“ wählt
- **THEN** ersetzt die App das Token in `safeStorage` und lehnt Anfragen mit dem bisherigen Token sofort ab

### Requirement: Lese- und optionaler Schreibumfang unter Wahrung aller Invarianten
Im Standard-Aktivmodus SHALL der MCP-Server ausschließlich lesende Werkzeuge (Wissen, offene Aufgaben, Termine) anbieten. Lokale Schreibwerkzeuge (Notizen mit `.history/`-Sicherung, Aufgaben als `external = true`) MUST nur verfügbar sein, wenn der Nutzer zusätzlich „Lokale Schreibzugriffe erlauben“ aktiviert hat. Nach außen wirkende Aktionen (Google-Kalender schreiben) sowie Zugriff auf Geheimnisse oder Pfade außerhalb von `memory/` MUST nie über MCP möglich sein.

#### Scenario: Nur-Lesen bei Standard-Aktivierung
- **WHEN** der MCP-Server aktiv ist, aber „Lokale Schreibzugriffe erlauben“ aus bleibt
- **THEN** stehen nur Lese-Werkzeuge zur Verfügung und Schreibaufrufe werden abgelehnt

#### Scenario: Notiz über MCP ändern erstellt Historie
- **WHEN** „Lokale Schreibzugriffe erlauben“ aktiv ist und ein MCP-Client eine bestehende Notiz ändert
- **THEN** legt die App vorher eine Sicherungskopie in `memory/.history/` an

#### Scenario: Aufgabe über MCP gilt als externer Inhalt
- **WHEN** ein MCP-Client eine neue Aufgabe anlegt und der Nutzer später im Family-Brain-Chat Aufgaben abruft
- **THEN** sperrt diese Aufgabe Auto-Approve im laufenden Chat-Zug wie eine aus Notion importierte Aufgabe

#### Scenario: Kalender-Schreiben und Pfadausbruch gesperrt
- **WHEN** ein MCP-Client versucht, einen Google-Kalendertermin anzulegen oder `../family-brain.db` zu lesen
- **THEN** weist der Server den Aufruf zurück

### Requirement: Datenschutz-Hinweis bei verbundenen Dritt-Apps
Die Einstellungen und `site/datenschutz.html` MUST klar darauf hinweisen, dass der lokale MCP-Zugang standardmäßig aus ist und Daten, die eine verbundene Dritt-App abruft, den Datenschutzbedingungen dieser Dritt-App unterliegen.

#### Scenario: Hinweis vor dem Einschalten sichtbar
- **WHEN** der Nutzer in den Einstellungen den Abschnitt „Lokaler MCP-Zugang (für Fortgeschrittene)“ öffnet
- **THEN** erklärt ein kurzer deutscher Hinweis, dass verbundene KI-Programme Daten an deren jeweiligen Anbieter senden können
