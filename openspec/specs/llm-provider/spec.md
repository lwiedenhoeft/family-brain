# llm-provider Specification

## Purpose
Stellt allen KI-Funktionen einen einheitlichen Zugang zum gewählten LLM-Anbieter bereit, mit Key-Prüfung, zwei Modellstufen und verständlichen Fehlermeldungen.

## Requirements

### Requirement: Anbieterwahl
Die App SHALL die Anbieter Gemini, OpenAI und Anthropic anbieten. Gemini MUST vorausgewählt und als „Empfohlen“ markiert sein. Es ist genau ein Anbieter aktiv.

#### Scenario: Standard
- **WHEN** der Schritt „KI-Anbieter“ zum ersten Mal erscheint
- **THEN** ist Gemini gewählt und als „Empfohlen“ markiert

### Requirement: Key prüfen vor dem Speichern
Die App SHALL einen eingegebenen Key mit einem minimalen Aufruf beim Anbieter prüfen und ihn nur bei Erfolg verschlüsselt speichern.

#### Scenario: Gültiger Key
- **WHEN** der Nutzer einen gültigen Key eingibt und „Key testen“ wählt
- **THEN** zeigt die App „Key funktioniert“
- **AND** der Key ist gespeichert und der Anbieter aktiv

#### Scenario: Ungültiger Key
- **WHEN** der Anbieter den Key ablehnt
- **THEN** zeigt die App „Der Key wurde abgelehnt“ und speichert nichts

#### Scenario: Key nicht verschlüsselbar
- **WHEN** der Key gültig ist, die Verschlüsselung aber nicht verfügbar ist
- **THEN** wird nichts gespeichert
- **AND** die App zeigt eine deutsche Meldung, dass ein Schlüsselbund (z. B. GNOME Keyring oder KWallet) eingerichtet werden muss

### Requirement: Key nur im App-Kern
Ein gespeicherter Key MUST nie an die Oberfläche zurückgegeben werden; die Oberfläche erfährt nur, ob für einen Anbieter ein Key existiert.

#### Scenario: Einstellungen öffnen
- **WHEN** die Einstellungsseite den aktiven Anbieter zeigt
- **THEN** steht dort „Key gespeichert“ statt des Keys

### Requirement: Modellstufen
Die App SHALL je Anbieter ein Standardmodell für die Stufe „schnell“ und eines für „gründlich“ haben. KI-Funktionen wählen eine Stufe, nicht ein Modell.

#### Scenario: Standardmodelle
- **WHEN** nichts anderes eingestellt ist
- **THEN** nutzt die App für jede Stufe das Standardmodell des aktiven Anbieters

#### Scenario: Eigenes Modell
- **WHEN** in den Einstellungen für „gründlich“ ein anderer Modellname eingetragen ist
- **THEN** nutzen Aufrufe der Stufe „gründlich“ dieses Modell

### Requirement: Verständliche Fehler
Schlägt ein LLM-Aufruf fehl, SHALL die App ihn einer der Kategorien „Key ungültig“, „Kontingent erschöpft“, „Anbieter nicht erreichbar“ oder „Unbekannter Fehler“ zuordnen und eine deutsche Meldung mit Button „Zu den Einstellungen“ zeigen. Die App MUST weder automatisch den Anbieter wechseln noch den Aufruf selbstständig wiederholen.

#### Scenario: Kontingent erschöpft
- **WHEN** der Anbieter mit „zu viele Anfragen“ antwortet
- **THEN** erscheint „Das Kontingent beim KI-Anbieter ist erschöpft“ mit Button „Zu den Einstellungen“
- **AND** es erfolgt kein weiterer Aufruf

#### Scenario: Keine Verbindung
- **WHEN** der Anbieter nicht erreichbar ist
- **THEN** erscheint „Der KI-Anbieter ist gerade nicht erreichbar“

### Requirement: Keys bleiben beim Anbieterwechsel
Wechselt der Nutzer den Anbieter, SHALL der Key des vorherigen Anbieters gespeichert bleiben, damit ein Zurückwechseln ohne erneute Eingabe möglich ist.

#### Scenario: Zurückwechseln
- **WHEN** der Nutzer von Gemini zu OpenAI und wieder zu Gemini wechselt
- **THEN** ist der Gemini-Key weiterhin vorhanden

### Requirement: Prompt-Caching bei Anthropic
Bei Chat-Aufrufen (inkl. Ramp-up) über Anthropic SHALL die App das automatische Prompt-Caching aktivieren (`cache_control: ephemeral`), damit System-Prompt, Werkzeuge und Verlauf über Werkzeug-Schritte und Folgefragen hinweg wiederverwendet werden. Einmalige Aufrufe ohne Wiederholung (Wochenbriefing, Key-Prüfung) MUST kein Prompt-Caching anfordern. Andere Anbieter erhalten keine Anthropic-Cache-Option.

#### Scenario: Chat-Aufruf über Anthropic
- **WHEN** der Nutzer eine Nachricht im Chat oder im Ramp-up mit dem Anbieter Anthropic sendet
- **THEN** sendet die App die Anfrage an Anthropic mit aktiviertem Prompt-Caching (`cache_control: ephemeral`)

#### Scenario: Einmaliger Aufruf über Anthropic
- **WHEN** das Wochenbriefing oder die Key-Prüfung über Anthropic läuft
- **THEN** fordert die App kein Prompt-Caching an

#### Scenario: Anderer Anbieter im Chat
- **WHEN** der Nutzer eine Nachricht im Chat mit Gemini, OpenAI oder dem ChatGPT-Abo sendet
- **THEN** setzt die App keine Anthropic-Cache-Option
