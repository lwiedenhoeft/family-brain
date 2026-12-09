# Spec Delta

## Purpose

Öffentliche Website von Family Brain: erklärt die App, macht den Download auffindbar und legt offen, welche Daten die App wohin sendet. Grundlage für Pilotfamilien und die Google-Verifizierung.

## ADDED Requirements

### Requirement: Startseite
Die Website SHALL eine deutsche Startseite haben, die in einfachen Worten erklärt, was Family Brain tut und dass die Daten lokal auf dem Familienrechner bleiben. Sie MUST auf die neueste Version bei GitHub Releases, auf den Quellcode und auf Datenschutzerklärung und Impressum verlinken.

#### Scenario: Familie sucht den Download
- **WHEN** jemand die Startseite öffnet
- **THEN** führt ein Link zur neuesten Version bei GitHub Releases
- **AND** Datenschutzerklärung und Impressum sind von der Startseite aus mit einem Klick erreichbar

#### Scenario: Google-Warnhinweis
- **WHEN** eine Familie die Startseite liest
- **THEN** erklärt sie, dass Google bei der Anmeldung „Google hat diese App nicht überprüft“ zeigen kann und wie man fortfährt

### Requirement: Datenschutzerklärung deckt jeden Datenfluss ab
Die Datenschutzerklärung SHALL für jeden Weg, auf dem Daten den Rechner verlassen, nennen: welche Daten, an wen, wann und ob es abschaltbar ist. Das sind: der gewählte KI-Anbieter (Chat-Ausschnitte, Fotos, PDFs, Sprachaufnahmen), Google Kalender, Notion bei mobilem Zugriff, Absturzberichte, Update-Prüfung und der Besuch der Website selbst. Sie MUST sagen, dass der Betreiber keinen eigenen Server betreibt und keine Daten der Familien erhält.

#### Scenario: Neuer Datenfluss in der App
- **WHEN** die App einen neuen Weg bekommt, auf dem Daten den Rechner verlassen
- **THEN** wird die Datenschutzerklärung im selben Change ergänzt

#### Scenario: Mobiler Zugriff
- **WHEN** eine Familie liest, was bei mobilem Zugriff passiert
- **THEN** nennt die Erklärung die übertragenen Felder (Titel, Fälligkeit, Zuständigkeit, Erledigt, Wiederholungstext) und dass Claude oder ChatGPT darauf über ihren eigenen Notion-Connector zugreifen

### Requirement: Google-Nutzerdaten
Die Datenschutzerklärung SHALL beschreiben, wofür die App Google-Kalenderdaten nutzt, dass sie sie nur lokal und nur für diese Funktionen verarbeitet, sie nur als Kontext an den von der Familie gewählten KI-Anbieter weitergibt, und wie die Familie den Zugriff widerruft. Sie MUST erklären, dass die Nutzung den „Limited Use“-Anforderungen der Google API Services User Data Policy entspricht.

#### Scenario: Prüfung durch Google
- **WHEN** Google bei der Verifizierung die Datenschutzerklärung prüft
- **THEN** findet es Zweck, Weitergabe, Speicherort, Löschung/Widerruf und die Limited-Use-Erklärung für Kalenderdaten

### Requirement: Keine Tracker auf der Website
Die Website MUST ohne Cookies, Analytics, eingebettete fremde Inhalte und extern geladene Schriften oder Skripte auskommen.

#### Scenario: Seitenaufruf
- **WHEN** jemand eine Seite der Website lädt
- **THEN** stellt der Browser nur Anfragen an die Adresse der Website selbst

### Requirement: Keine Veröffentlichung mit Platzhaltern
Impressum und Verantwortlicher SHALL als Platzhalter im Repo stehen. Die Veröffentlichung MUST fehlschlagen, solange ein Platzhalter enthalten ist.

#### Scenario: Platzhalter nicht ausgefüllt
- **WHEN** die Veröffentlichung startet und eine Seite noch `[NAME]` enthält
- **THEN** bricht sie mit einer Meldung ab, die die Datei und den Platzhalter nennt, und die bisherige Website bleibt online

#### Scenario: Ausgefüllt
- **WHEN** alle Platzhalter ersetzt sind und eine Änderung an `site/` auf `main` landet
- **THEN** ist die neue Fassung online

### Requirement: Link aus der App
Die Einstellungen und der Schritt „Fehlerberichte“ der Einrichtung SHALL die Datenschutzerklärung verlinken. Der Link MUST im Standardbrowser öffnen, nicht im App-Fenster.

#### Scenario: Link in den Einstellungen
- **WHEN** der Nutzer in den Einstellungen auf „Datenschutzerklärung“ klickt
- **THEN** öffnet sich die Datenschutzerklärung im Standardbrowser
