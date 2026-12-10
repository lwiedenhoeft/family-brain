## MODIFIED Requirements

### Requirement: Anbieterwahl
Die App SHALL die Anbieter Gemini, OpenAI, Anthropic und „ChatGPT-Abo“ anbieten. Gemini MUST vorausgewählt und als „Empfohlen“ markiert sein. Beim „ChatGPT-Abo“ SHALL ein Hinweis stehen, dass es für Familien mit ChatGPT Plus oder Pro gedacht ist und keinen Key braucht. Es ist genau ein Anbieter aktiv.

#### Scenario: Standard
- **WHEN** der Schritt „KI-Anbieter“ zum ersten Mal erscheint
- **THEN** ist Gemini gewählt und als „Empfohlen“ markiert

#### Scenario: ChatGPT-Abo wählen
- **WHEN** der Nutzer „ChatGPT-Abo“ auswählt
- **THEN** zeigt die App statt eines Key-Felds den Knopf „Mit ChatGPT anmelden“
- **AND** den Hinweis, dass ChatGPT Plus oder Pro nötig ist und die Nutzung zum Abo-Kontingent zählt

### Requirement: Verständliche Fehler
Schlägt ein LLM-Aufruf fehl, SHALL die App ihn einer der Kategorien „Key ungültig“, „Kontingent erschöpft“, „Anbieter nicht erreichbar“, „Abo nicht berechtigt“, „Anmeldung getrennt“ oder „Unbekannter Fehler“ zuordnen und eine deutsche Meldung mit Button „Zu den Einstellungen“ zeigen. Die App MUST weder automatisch den Anbieter wechseln noch den Aufruf selbstständig wiederholen.

#### Scenario: Kontingent erschöpft
- **WHEN** der Anbieter mit „zu viele Anfragen“ antwortet
- **THEN** erscheint „Das Kontingent beim KI-Anbieter ist erschöpft“ mit Button „Zu den Einstellungen“
- **AND** es erfolgt kein weiterer Aufruf

#### Scenario: Keine Verbindung
- **WHEN** der Anbieter nicht erreichbar ist
- **THEN** erscheint „Der KI-Anbieter ist gerade nicht erreichbar“

#### Scenario: Abo-Kontingent aufgebraucht
- **WHEN** OpenAI eine Anfrage über das ChatGPT-Abo wegen erreichter Nutzungsgrenze ablehnt
- **THEN** erscheint „Das Kontingent Ihres ChatGPT-Abos ist für den Moment aufgebraucht“ mit einem Link zur Nutzungsübersicht in den ChatGPT-Einstellungen
- **AND** es erfolgt kein weiterer Aufruf und kein Wechsel zu einem Key

#### Scenario: Abo nicht berechtigt
- **WHEN** OpenAI meldet, dass das Konto das Abo in anderen Apps nicht nutzen darf
- **THEN** erscheint „Ihr ChatGPT-Konto kann in Family Brain nicht genutzt werden (nötig ist ChatGPT Plus oder Pro)“ mit Button „Zu den Einstellungen“

#### Scenario: Anmeldung getrennt
- **WHEN** OpenAI die gespeicherte ChatGPT-Anmeldung nicht mehr anerkennt
- **THEN** erscheint „Die Verbindung zu ChatGPT wurde getrennt. Bitte melden Sie sich erneut an.“ mit Button „Zu den Einstellungen“

### Requirement: Keys bleiben beim Anbieterwechsel
Wechselt der Nutzer den Anbieter, SHALL der Key des vorherigen Anbieters gespeichert bleiben, damit ein Zurückwechseln ohne erneute Eingabe möglich ist. Dasselbe SHALL für eine bestehende ChatGPT-Anmeldung gelten.

#### Scenario: Zurückwechseln
- **WHEN** der Nutzer von Gemini zu OpenAI und wieder zu Gemini wechselt
- **THEN** ist der Gemini-Key weiterhin vorhanden

#### Scenario: Zurück zum ChatGPT-Abo
- **WHEN** der Nutzer vom ChatGPT-Abo zu Gemini und wieder zum ChatGPT-Abo wechselt
- **THEN** ist die ChatGPT-Anmeldung weiterhin vorhanden und keine erneute Anmeldung nötig

## ADDED Requirements

### Requirement: Abo prüfen nach der Anmeldung
Nach einer erfolgreichen ChatGPT-Anmeldung SHALL die App mit einem minimalen Aufruf prüfen, ob das Abo Anfragen erlaubt, und den Anbieter nur bei Erfolg aktivieren. Ein Fehler MUST mit derselben Meldung wie im Chat angezeigt werden.

#### Scenario: Kostenloses ChatGPT-Konto
- **WHEN** sich der Nutzer mit einem Konto ohne berechtigtes Abo anmeldet
- **THEN** wird der Anbieter nicht aktiviert
- **AND** die App zeigt „Ihr ChatGPT-Konto kann in Family Brain nicht genutzt werden (nötig ist ChatGPT Plus oder Pro)“

#### Scenario: Berechtigtes Abo
- **WHEN** der Prüfaufruf gelingt
- **THEN** zeigt die App „Mit ChatGPT verbunden“ und das ChatGPT-Abo ist aktiv

### Requirement: Modelle beim ChatGPT-Abo
Beim ChatGPT-Abo SHALL die App für die Stufen „schnell“ und „gründlich“ Standardmodelle nutzen, die mit ChatGPT Plus verfügbar sind. Steht ein eingestelltes Modell für das Konto nicht zur Verfügung, MUST die App das melden, statt still ein anderes Modell zu nutzen.

#### Scenario: Modell nicht im Abo
- **WHEN** für „gründlich“ ein Modellname eingetragen ist, den das ChatGPT-Konto nicht anbietet
- **THEN** erscheint „Dieses Modell ist mit Ihrem ChatGPT-Abo nicht verfügbar“ mit Button „Zu den Einstellungen“
