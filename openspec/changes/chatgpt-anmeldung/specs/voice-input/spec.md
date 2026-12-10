## MODIFIED Requirements

### Requirement: Anbieter ohne Audio
Ist Anthropic oder das ChatGPT-Abo der aktive Anbieter, SHALL der Mikrofon-Button deaktiviert sein. Neben dem Button MUST ein sichtbarer Hinweis (nicht nur ein Tooltip) erklären, dass Spracheingabe mit diesem Anbieter nicht verfügbar ist, und den Ausweg nennen: in den Einstellungen OpenAI oder Gemini wählen. Die Anbieterwahl in der Einrichtung SHALL bei Anthropic und beim ChatGPT-Abo darauf hinweisen, dass Spracheingabe dann fehlt.

#### Scenario: Anthropic aktiv
- **WHEN** Anthropic aktiv ist und der Nutzer den Chat öffnet
- **THEN** ist der Mikrofon-Button ausgegraut
- **AND** daneben steht sichtbar, dass Spracheingabe OpenAI oder Gemini braucht, mit Verweis auf die Einstellungen

#### Scenario: ChatGPT-Abo aktiv
- **WHEN** das ChatGPT-Abo aktiv ist und der Nutzer das Dashboard oder den Chat öffnet
- **THEN** ist der Mikrofon-Button ausgegraut mit dem Hinweis „Spracheingabe ist mit dem ChatGPT-Abo nicht verfügbar“
- **AND** daneben steht sichtbar, dass Spracheingabe OpenAI oder Gemini braucht, mit Verweis auf die Einstellungen
- **AND** es wird keine Aufnahme an OpenAI gesendet

#### Scenario: Anbieterwahl
- **WHEN** der Nutzer in der Einrichtung Anthropic oder das ChatGPT-Abo auswählt
- **THEN** sieht er den Hinweis, dass Spracheingabe mit diesem Anbieter nicht verfügbar ist
