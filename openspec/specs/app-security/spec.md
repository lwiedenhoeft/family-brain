# app-security Specification

## Purpose
Definiert die Sicherheitsgrenze zwischen der Oberfläche und dem App-Kern, damit eingeschleuste Inhalte (z. B. aus Uploads oder LLM-Antworten) weder Systemzugriff erhalten noch Daten nach außen schicken können.

## Requirements

### Requirement: Isolierte Oberfläche
Die Oberfläche SHALL ohne direkten Zugriff auf Node.js, das Dateisystem oder Betriebssystem-Funktionen laufen. Sie MUST ausschließlich über eine fest definierte Liste von Funktionen mit dem App-Kern kommunizieren.

#### Scenario: Kein Node-Zugriff
- **WHEN** Code in der Oberfläche versucht, `require` oder `process` zu verwenden
- **THEN** sind diese nicht verfügbar

#### Scenario: Nur freigegebene Funktionen
- **WHEN** die Oberfläche eine Funktion des App-Kerns aufruft, die nicht in der freigegebenen Liste steht
- **THEN** ist der Aufruf nicht möglich

### Requirement: Absenderprüfung
Der App-Kern SHALL jede Anfrage aus der Oberfläche nur dann bearbeiten, wenn sie aus dem eigenen Hauptfenster mit der eigenen App-Herkunft stammt.

#### Scenario: Fremder Absender
- **WHEN** eine Anfrage von einem Fenster oder Frame mit fremder Herkunft eintrifft
- **THEN** lehnt der App-Kern sie ab
- **AND** protokolliert die Ablehnung im lokalen Log

### Requirement: Keine fremden Inhalte im Fenster
Das Hauptfenster SHALL ausschließlich die mitgelieferte Oberfläche anzeigen. Navigationen zu anderen Adressen und das Öffnen neuer Fenster MUST blockiert werden. https-Adressen öffnen erst nach Bestätigung durch den Nutzer in einem Dialog im Standard-Browser, damit weder Links noch Skripte unbemerkt Daten an den Browser übergeben.

#### Scenario: Externer Link
- **WHEN** der Nutzer auf einen https-Link klickt
- **THEN** fragt die App „Diese Seite im Browser öffnen?“ mit der Zieladresse
- **AND** erst nach Bestätigung öffnet sich der Link im Standard-Browser
- **AND** das Hauptfenster bleibt unverändert

#### Scenario: Öffnen abgelehnt
- **WHEN** der Nutzer den Dialog abbricht
- **THEN** wird nichts geöffnet

#### Scenario: Navigation umgeleitet
- **WHEN** Inhalte im Fenster versuchen, zu einer fremden Adresse zu navigieren
- **THEN** wird die Navigation blockiert

#### Scenario: Unsicheres Link-Schema
- **WHEN** ein Link ein anderes Schema als https verwendet (z. B. `file:` oder `javascript:`)
- **THEN** wird er weder im Fenster noch extern geöffnet

### Requirement: Content Security Policy
Die Oberfläche SHALL eine Content Security Policy erzwingen, die Skripte nur aus der App selbst zulässt und keine Netzwerkverbindungen aus der Oberfläche erlaubt. Netzwerkzugriffe (LLM, Google) laufen ausschließlich im App-Kern.

#### Scenario: Eingeschleustes Skript
- **WHEN** Inhalte ein Inline-Skript oder ein Skript von einer fremden Adresse laden wollen
- **THEN** blockiert die Oberfläche die Ausführung

#### Scenario: Netzwerkzugriff aus der Oberfläche
- **WHEN** die Oberfläche eine Verbindung zu einer externen Adresse aufbauen will
- **THEN** wird die Verbindung blockiert

### Requirement: Keine Berechtigungen ohne Bedarf
Die App SHALL Berechtigungsanfragen der Oberfläche standardmäßig ablehnen. Ausgenommen ist ausschließlich der Mikrofonzugriff (nur Audio, keine Kamera) für das eigene Hauptfenster, der für die Spracheingabe benötigt wird.

#### Scenario: Unangeforderte Berechtigung
- **WHEN** die Oberfläche eine andere Berechtigung als das Mikrofon anfragt (z. B. Kamera, Standort, Benachrichtigungen)
- **THEN** wird die Anfrage abgelehnt

#### Scenario: Mikrofon für Spracheingabe
- **WHEN** das eigene Hauptfenster nur Audio anfragt
- **THEN** wird die Anfrage erlaubt
