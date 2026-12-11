## ADDED Requirements

### Requirement: Mobiler-Zugriff-Status und erneute Einrichtungshilfe
In der Einstellungskarte „Kalender & Mobil“ SHALL der Abschnitt „Mobiler Zugriff“ bei aktiver Verbindung eine kompakte Status-Checkliste (Notion verbunden, Handy getestet, zweites Elternteil geteilt) zeigen und jederzeit den Button „Einrichtungs-Hilfe öffnen“ anbieten, um ein weiteres Handy einzurichten oder die Anleitung für eine andere App (Claude, ChatGPT, Gemini) anzuzeigen. Die gewählte App-Präferenz und der Checklisten-Stand werden dauerhaft lokal gespeichert.

#### Scenario: Zweites Handy später einrichten
- **WHEN** mobiler Zugriff bereits aktiv ist und ein Elternteil in den Einstellungen „Einrichtungs-Hilfe öffnen“ wählt
- **THEN** öffnet sich der Assistent direkt bei der App-Wahl und Handy-Anleitung, ohne Notion neu anzumelden

#### Scenario: Checklisten-Stand bleibt nach Neustart erhalten
- **WHEN** der Nutzer „Mit zweitem Elternteil geteilt“ abhakt und die App neu startet
- **THEN** bleibt dieser Status in den Einstellungen gespeichert
