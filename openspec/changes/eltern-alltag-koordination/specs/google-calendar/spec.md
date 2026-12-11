## ADDED Requirements

### Requirement: Optionale Partner-Einladung bei Kalendereinträgen
Ist für das jeweils andere Elternteil in den Einstellungen eine E-Mail-Adresse hinterlegt, SHALL jede Kalender-Action-Card eine optionale Checkbox „Auch <Name> per Termin-Einladung informieren“ anbieten. Nur wenn diese aktiv angehakt ist, übergibt die App beim bestätigten Anlegen des Termins die E-Mail-Adresse als Teilnehmer (`attendees`) an Google Calendar.

#### Scenario: Termin mit Partner-Einladung bestätigen
- **WHEN** für Ben eine Einladungs-E-Mail hinterlegt ist, Anna auf einer Kalender-Action-Card „Auch Ben per Termin-Einladung informieren“ anhakt und bestätigt
- **THEN** legt Family Brain den Termin in Google Calendar mit Ben als eingeladenem Teilnehmer an

#### Scenario: Termin ohne Partner-Einladung
- **WHEN** die Checkbox nicht angehakt oder keine E-Mail-Adresse hinterlegt ist
- **THEN** legt Family Brain den Termin ohne Teilnehmer-Einladung an

### Requirement: Profil-E-Mails verlassen nie Richtung KI-Anbieter
In den Einstellungen hinterlegte E-Mail-Adressen der Eltern MUST ausschließlich lokal gespeichert und bei ausdrücklicher Termin-Einladung an Google Calendar übergeben werden. Sie MUST NOT in Prompts, Werkzeug-Ausgaben für KI-Modelle oder Absturzberichten erscheinen; `site/datenschutz.html` dokumentiert diesen optionalen Datenfluss.

#### Scenario: E-Mail-Adresse bleibt dem KI-Modell verborgen
- **WHEN** beide Eltern E-Mail-Adressen für Termin-Einladungen gespeichert haben und im Chat einen Termin vorschlagen lassen
- **THEN** enthält der an den KI-Anbieter gesendete Kontext keine dieser E-Mail-Adressen
