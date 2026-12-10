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
Ist Anthropic der aktive Anbieter, SHALL der Mikrofon-Button deaktiviert sein. Neben dem Button MUST ein sichtbarer Hinweis (nicht nur ein Tooltip) erklären, dass Spracheingabe mit Anthropic nicht verfügbar ist, und den Ausweg nennen: in den Einstellungen OpenAI oder Gemini wählen. Die Anbieterwahl in der Einrichtung SHALL bei Anthropic darauf hinweisen, dass Spracheingabe dann fehlt.

#### Scenario: Anthropic aktiv
- **WHEN** Anthropic aktiv ist und der Nutzer den Chat öffnet
- **THEN** ist der Mikrofon-Button ausgegraut
- **AND** daneben steht sichtbar, dass Spracheingabe OpenAI oder Gemini braucht, mit Verweis auf die Einstellungen

#### Scenario: Anbieterwahl
- **WHEN** der Nutzer in der Einrichtung Anthropic auswählt
- **THEN** sieht er den Hinweis, dass Spracheingabe mit Anthropic nicht verfügbar ist

### Requirement: Keine Browser-Spracherkennung
Die App MUST NOT die Spracherkennung des Browsers bzw. von Chromium verwenden, da diese Audio an Dritte sendet.

#### Scenario: Transkriptionsweg
- **WHEN** eine Aufnahme transkribiert wird
- **THEN** geht das Audio ausschließlich an den aktiven KI-Anbieter
