## MODIFIED Requirements

### Requirement: Anbieter ohne Audio
Ist Anthropic der aktive Anbieter, SHALL der Mikrofon-Button deaktiviert sein. Neben dem Button MUST ein sichtbarer Hinweis (nicht nur ein Tooltip) erklären, dass Spracheingabe mit Anthropic nicht verfügbar ist, und den Ausweg nennen: in den Einstellungen OpenAI oder Gemini wählen. Die Anbieterwahl in der Einrichtung SHALL bei Anthropic darauf hinweisen, dass Spracheingabe dann fehlt.

#### Scenario: Anthropic aktiv
- **WHEN** Anthropic aktiv ist und der Nutzer den Chat öffnet
- **THEN** ist der Mikrofon-Button ausgegraut
- **AND** daneben steht sichtbar, dass Spracheingabe OpenAI oder Gemini braucht, mit Verweis auf die Einstellungen

#### Scenario: Anbieterwahl
- **WHEN** der Nutzer in der Einrichtung Anthropic auswählt
- **THEN** sieht er den Hinweis, dass Spracheingabe mit Anthropic nicht verfügbar ist
