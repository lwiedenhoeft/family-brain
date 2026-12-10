# Spec Delta

## Purpose

Lässt eine Familie ihr bestehendes ChatGPT-Abo für die KI-Funktionen nutzen: Anmeldung im Browser statt eines API-Keys, sichere Ablage und Erneuerung der Anmeldung, Abmelden mit Widerruf.

## ADDED Requirements

### Requirement: Anmeldung im Standard-Browser
Wählt der Nutzer „Mit ChatGPT anmelden“, SHALL die App die Anmeldeseite von OpenAI im Standard-Browser öffnen und die Rückkehr über eine nur lokal erreichbare Adresse empfangen. Die App MUST NOT selbst ein Anmeldeformular zeigen oder ChatGPT-Passwörter entgegennehmen.

#### Scenario: Erfolgreiche Anmeldung
- **WHEN** der Nutzer sich im Browser anmeldet und der Nutzung seines Abos zustimmt
- **THEN** zeigt die App „Mit ChatGPT verbunden“ und die E-Mail-Adresse des Kontos
- **AND** „ChatGPT-Abo“ ist der aktive Anbieter

#### Scenario: Abbruch im Browser
- **WHEN** der Nutzer die Anmeldung im Browser abbricht oder die Zustimmung verweigert
- **THEN** speichert die App nichts und zeigt „Die Anmeldung wurde abgebrochen“
- **AND** der bisher aktive Anbieter bleibt aktiv

#### Scenario: Zeitüberschreitung
- **WHEN** nach fünf Minuten keine Rückkehr aus dem Browser kam
- **THEN** beendet die App das Warten und zeigt, dass die Anmeldung erneut gestartet werden kann

### Requirement: Zustimmung zur Abo-Nutzung erforderlich
Die App SHALL eine Anmeldung nur dann als nutzbar speichern, wenn OpenAI die Berechtigung zur Nutzung des ChatGPT-Abos erteilt hat. Fehlt sie, MUST die App erklären, dass ohne diese Zustimmung keine Anfragen möglich sind, und eine erneute Anmeldung anbieten.

#### Scenario: Nur Anmeldung ohne Abo-Freigabe
- **WHEN** die Anmeldung gelingt, die Berechtigung zur Abo-Nutzung aber fehlt
- **THEN** wird der Anbieter nicht aktiviert
- **AND** die App zeigt „Ohne Freigabe Ihres ChatGPT-Abos kann Family Brain keine Anfragen stellen“ mit dem Knopf „Erneut anmelden“

### Requirement: Anmeldedaten nur verschlüsselt im App-Kern
Die App SHALL Zugangs-, Erneuerungs- und Identitätstoken ausschließlich über die verschlüsselte Geheimnisablage speichern. Die Oberfläche MUST nur den Verbindungsstatus und die E-Mail-Adresse erhalten. Token MUST NOT in Datenbank, Log, Absturzbericht oder einer URL erscheinen.

#### Scenario: Status in der Oberfläche
- **WHEN** die Oberfläche den Zustand der ChatGPT-Anmeldung abfragt
- **THEN** erhält sie nur „verbunden“ oder „nicht verbunden“ und gegebenenfalls die E-Mail-Adresse

#### Scenario: Kein Schlüsselbund
- **WHEN** die Verschlüsselung des Betriebssystems nicht verfügbar ist
- **THEN** speichert die App keine Anmeldung und zeigt dieselbe Schlüsselbund-Meldung wie beim Speichern eines Keys

### Requirement: Kontodaten gehen nicht an das Modell
Die App MUST die E-Mail-Adresse und Kontokennungen aus der ChatGPT-Anmeldung nur zur Anzeige in den Einstellungen verwenden. Sie MUST NOT Teil von Prompts, Werkzeugergebnissen oder Absturzberichten sein.

#### Scenario: Chat-Anfrage
- **WHEN** eine Chat-Anfrage über das ChatGPT-Abo gesendet wird
- **THEN** enthält der gesendete Kontext weder die E-Mail-Adresse noch Kontokennungen der Anmeldung

### Requirement: Selbstständige Erneuerung
Die App SHALL eine ablaufende Anmeldung vor einer Anfrage selbstständig erneuern und die erneuerten Token sofort speichern. Gleichzeitige Anfragen MUST eine einzige Erneuerung teilen. Ist die Erneuerung endgültig abgelehnt, SHALL die App die ungültigen Token löschen und zur erneuten Anmeldung auffordern.

#### Scenario: Abgelaufenes Zugangstoken
- **WHEN** das Zugangstoken abgelaufen ist und der Nutzer eine Chat-Nachricht sendet
- **THEN** erneuert die App die Anmeldung und sendet die Nachricht ohne Rückfrage

#### Scenario: Zwei Anfragen zugleich
- **WHEN** Chat und Wochenbriefing gleichzeitig eine Erneuerung bräuchten
- **THEN** erfolgt genau eine Erneuerung bei OpenAI

#### Scenario: Anmeldung widerrufen
- **WHEN** der Nutzer die App in den ChatGPT-Einstellungen getrennt hat und die Erneuerung deshalb abgelehnt wird
- **THEN** löscht die App die gespeicherten Token
- **AND** zeigt „Die Verbindung zu ChatGPT wurde getrennt. Bitte melden Sie sich erneut an.“ mit Button „Zu den Einstellungen“

#### Scenario: Netzwerkfehler bei der Erneuerung
- **WHEN** die Erneuerung wegen fehlender Verbindung scheitert
- **THEN** bleiben die gespeicherten Token erhalten
- **AND** die App zeigt „Der KI-Anbieter ist gerade nicht erreichbar“

### Requirement: Abmelden mit Widerruf
Wählt der Nutzer „Abmelden“, SHALL die App die Anmeldung bei OpenAI widerrufen und danach die Token lokal löschen. Gelingt der Widerruf nicht, MUST die App trotzdem lokal löschen und darauf hinweisen, dass die Verbindung in den ChatGPT-Einstellungen getrennt werden kann.

#### Scenario: Abmelden
- **WHEN** der Nutzer in den Einstellungen „Abmelden“ wählt
- **THEN** widerruft die App die Anmeldung und löscht die Token
- **AND** die Einstellungen zeigen „Nicht verbunden“

#### Scenario: Widerruf nicht erreichbar
- **WHEN** OpenAI beim Abmelden nicht erreichbar ist
- **THEN** sind die Token lokal gelöscht
- **AND** die App zeigt den Hinweis, die Verbindung in den ChatGPT-Einstellungen zu trennen, mit Link dorthin

### Requirement: Installationskennung
Die App SHALL beim ersten Anmelden eine zufällige, nicht personenbezogene Kennung dieser Installation erzeugen, sie bei jeder Anmeldung mitsenden und über Abmelden und erneutes Anmelden hinweg beibehalten.

#### Scenario: Erneute Anmeldung
- **WHEN** sich der Nutzer abmeldet und wieder anmeldet
- **THEN** sendet die App dieselbe Installationskennung wie beim ersten Mal
