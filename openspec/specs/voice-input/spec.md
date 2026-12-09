# voice-input Specification

## Purpose
Ermöglicht Eingaben per Sprache, die über den gewählten KI-Anbieter in Text umgewandelt werden, ohne Audio an weitere Dienste zu senden.

## Requirements

### Requirement: Aufnahme und Transkription
Im Chat und im Kennenlernen SHALL ein Mikrofon-Button eine Aufnahme starten und stoppen. Die Aufnahme MUST über den aktiven KI-Anbieter transkribiert werden; der Text erscheint im Eingabefeld zur Kontrolle und wird nicht automatisch gesendet.

#### Scenario: Diktieren
- **WHEN** der Nutzer aufnimmt „Morgen Turnbeutel waschen“ und stoppt
- **THEN** steht der erkannte Text im Eingabefeld

#### Scenario: Transkription schlägt fehl
- **WHEN** der Anbieter die Transkription ablehnt
- **THEN** zeigt die App die passende deutsche Fehlermeldung und das Eingabefeld bleibt unverändert

### Requirement: Anbieter ohne Audio
Ist Anthropic der aktive Anbieter, SHALL der Mikrofon-Button deaktiviert sein und als Hinweis erklären, dass dieser Anbieter keine Spracheingabe unterstützt.

#### Scenario: Anthropic aktiv
- **WHEN** Anthropic aktiv ist
- **THEN** ist der Mikrofon-Button ausgegraut mit dem Hinweis „Spracheingabe ist mit Anthropic nicht verfügbar“

### Requirement: Keine Browser-Spracherkennung
Die App MUST NOT die Spracherkennung des Browsers bzw. von Chromium verwenden, da diese Audio an Dritte sendet.

#### Scenario: Transkriptionsweg
- **WHEN** eine Aufnahme transkribiert wird
- **THEN** geht das Audio ausschließlich an den aktiven KI-Anbieter
