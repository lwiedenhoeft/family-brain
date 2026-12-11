## ADDED Requirements

### Requirement: Sichere Positivliste für App-Konfiguration per Chat
Die KI SHALL ausschließlich über dedizierte Werkzeuge eine eng definierte Positivliste an Alltagseinstellungen lesen und vorschlagen dürfen: `.ics`-Kalender-Abos (hinzufügen, umbenennen, ein-/ausblenden, entfernen), Wochenbriefing-Zeitpunkt, Erscheinungsbild, Elternnamen, sichtbare/Ziel-Google-Kalender und Autostart. Alle übrigen Einstellungen (insbesondere KI-Anbieter, Keys/Modelle, Auto-Approve, Fehlerberichte, Backup, OAuth-Verbindungen und MCP-Server) MUST strikt gesperrt bleiben.

#### Scenario: Wochenbriefing per Chat umstellen
- **WHEN** der Nutzer im Chat „Verschieb das Wochenbriefing auf Samstag 10 Uhr“ schreibt und die Action-Card bestätigt
- **THEN** speichert die App `briefing` als Samstag 10:00 und übernimmt die Änderung sofort ohne Neustart

#### Scenario: Sicherheits-Einstellung über Chat verweigert
- **WHEN** eine Anfrage (oder ein eingeschleuster Text) versucht, `autoApproveLocal`, `provider`, `crashReports` oder `backupFolder` über ein Chat-Werkzeug zu ändern
- **THEN** weist der Main-Prozess die Änderung ab und ändert keine Einstellung

### Requirement: Lesende Abfrage ohne Geheimnisse
Das lesende Konfigurationswerkzeug der KI SHALL nur den ungefährlichen Konfigurationsstand liefern (Erscheinungsbild, Briefing-Termin, Profilnamen, Autostart, verbundene Kalender-Namen, eingerichtete `.ics`-Abos ohne Zugangsdaten sowie Web-Such-Status). Geheimnisse, API-Keys, OAuth-Tokens, E-Mail-Adressen und `backupFolder` MUST nie enthalten sein.

#### Scenario: Aktuelle Einstellungen erfragen
- **WHEN** der Nutzer „Wann kommt mein Wochenbriefing und welche Kalender sind aktiv?“ fragt
- **THEN** liest die KI den ungefährlichen Konfigurationsstand und antwortet konkret, ohne Geheimnisse oder Kontodaten zu erhalten

### Requirement: Kalender-Abos per Chat vorschlagen und gegen Exfiltration schützen
Die KI SHALL neue `.ics`-Kalender-Abos als Action-Card vorschlagen dürfen. Eine Vorab-Prüfung per HTTPS (mit SSRF-Schutz und Termin-Vorschau auf der Karte) MUST ausschließlich erfolgen, wenn die URL wortgleich aus den Suchergebnissen desselben Zugs oder der Nutzernachricht stammt; frei konstruierte URLs dürfen erst nach Bestätigung abgerufen werden.

#### Scenario: Verifizierter Müllkalender aus der Web-Suche
- **WHEN** die Web-Suche eine offizielle `.ics`-URL liefert und die KI das Abo vorschlägt
- **THEN** prüft die App die unveränderte URL gegen SSRF- und `.ics`-Regeln und zeigt auf der Action-Card Name, Host, volle URL und bis zu 3 Beispiel-Termine

#### Scenario: Vom Modell erfundene URL wird nicht vorab aufgerufen
- **WHEN** die KI eine URL vorschlägt, die weder im Suchergebnis noch in der Nutzernachricht stand (z. B. mit angehängten Parametern)
- **THEN** sendet die App vor der Bestätigung durch den Nutzer keinen Netzwerk-Abruf an diese URL und zeigt die vollständige URL zur Prüfung auf der Action-Card

#### Scenario: Live-Übernahme in der Oberfläche
- **WHEN** der Nutzer eine bestätigungspflichtige Action-Card für „Erscheinungsbild: Dunkel“ oder ein neues `.ics`-Abo bestätigt
- **THEN** aktualisiert die Oberfläche Erscheinungsbild bzw. Kalenderansicht unmittelbar ohne App-Neustart
