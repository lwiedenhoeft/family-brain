# google-calendar Specification

## Purpose
Verbindet das Family Brain mit dem Google Kalender der Familie, damit Termine angezeigt, bei Fragen berücksichtigt und nach Bestätigung neu eingetragen werden können.

## Requirements

### Requirement: Anmeldung bei Google
Die App SHALL die Anmeldung über „Mit Google anmelden“ im Standard-Browser ermöglichen. Familien MUST dafür nichts in der Google Cloud Console einrichten. Nach erfolgreicher Anmeldung zeigt die App die E-Mail-Adresse des verbundenen Kontos.

#### Scenario: Anmeldung erfolgreich
- **WHEN** der Nutzer „Mit Google anmelden“ wählt und im Browser zustimmt
- **THEN** zeigt die App „Verbunden mit <E-Mail>“

#### Scenario: Anmeldung abgebrochen
- **WHEN** der Nutzer im Browser ablehnt oder das Fenster schließt
- **THEN** zeigt die App „Anmeldung abgebrochen“ und speichert nichts

#### Scenario: Gefälschte Rückmeldung
- **WHEN** an der lokalen Rückmeldeadresse eine Anfrage mit falschem Sicherheitswert (state) eintrifft
- **THEN** wird sie abgelehnt und nichts gespeichert

### Requirement: Zugangsdaten sicher speichern
Das Google-Zugriffstoken SHALL ausschließlich im verschlüsselten Geheimnis-Speicher liegen. „Verbindung trennen“ MUST das Token beim Gerät löschen und bei Google widerrufen.

#### Scenario: Verbindung trennen
- **WHEN** der Nutzer „Verbindung trennen“ wählt
- **THEN** ist kein Google-Token mehr gespeichert und die App zeigt „Nicht verbunden“

### Requirement: Kalenderauswahl
Nach der Anmeldung SHALL die App die Kalender des Kontos auflisten; der Nutzer wählt, welche angezeigt werden und in welchen neue Termine geschrieben werden. Standard: der Hauptkalender für beides. Als Ziel für neue Termine stehen nur Kalender mit Schreibrecht zur Wahl.

#### Scenario: Familienkalender wählen
- **WHEN** der Nutzer zusätzlich den Kalender „Familie“ auswählt
- **THEN** erscheinen dessen Termine auf dem Dashboard

### Requirement: Wochenansicht
Das Dashboard SHALL die Termine der nächsten 7 Tage aus den ausgewählten Kalendern nach Tagen gruppiert zeigen, ganztägige Termine ohne Uhrzeit. Ohne Verbindung zeigt es einen Hinweis mit Link zur Einrichtung.

#### Scenario: Termine sichtbar
- **WHEN** morgen um 15:00 „Elternabend“ im ausgewählten Kalender steht
- **THEN** zeigt das Dashboard unter dem morgigen Tag „15:00 Elternabend“

### Requirement: Termine im Chat
Die KI SHALL Termine eines Zeitraums ohne Rückfrage lesen können. Neue Termine MUST sie als Vorschlag anlegen; ein Kalendereintrag wird nur nach Bestätigung geschrieben – unabhängig von der Auto-Approve-Einstellung.

#### Scenario: Termin aus Elternbrief
- **WHEN** die KI aus einem Elternbrief „Laternenumzug am 11.11. um 17 Uhr“ einen Termin vorschlägt und Auto-Approve an ist
- **THEN** erscheint eine Action-Card, und der Termin steht erst nach „Bestätigen“ im Kalender

#### Scenario: Gelesene Termine sind externe Inhalte
- **WHEN** die KI in einem Zug Termine gelesen hat und danach eine lokale Änderung vorschlägt, während Auto-Approve an ist
- **THEN** wartet auch diese Änderung auf Bestätigung, weil Termintexte von Dritten stammen können

### Requirement: Verbindungsfehler
Ist das Token abgelaufen oder widerrufen, SHALL die App „Die Verbindung zu Google muss erneuert werden“ mit Button „Neu anmelden“ zeigen statt eines technischen Fehlers.

#### Scenario: Widerrufenes Token
- **WHEN** Google das gespeicherte Token ablehnt
- **THEN** erscheint die Meldung mit „Neu anmelden“
