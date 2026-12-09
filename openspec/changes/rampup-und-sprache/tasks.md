# Tasks

## 1. Kern

- [x] 1.1 Berechtigungs-Handler mit Ausnahme nur für Audio aus der App-Herkunft (reine Funktion); verifiziert durch Unit-Tests (audio ok, video/both/andere Herkunft/andere Berechtigung abgelehnt) und E2E (Notifications weiter abgelehnt)
- [x] 1.2 `transcribe` je Anbieter, Test-Modell-Transkription; IPC `voice:transcribe`; verifiziert durch Unit-Tests (Gemini-Pfad mit Mock-Modell, Anthropic → unsupported, Fehlerkategorie)
- [x] 1.3 Kennenlern-Modus im Chat (Prompt, Werkzeug `modul_abschliessen`, Bestätigungspflicht, `rampupDone` bei Bestätigung); verifiziert durch Unit-Tests (Vorschlag pending trotz Auto-Approve, Bestätigung hängt Abschnitt an und markiert Modul)

## 2. Oberfläche

- [x] 2.1 Mikrofon-Button (Aufnahme, Stopp, Text ins Feld, ausgegraut bei Anthropic) in Chat und Kennenlernen; verifiziert durch E2E (Anthropic ausgegraut; Transkript mit Test-Modell über Fake-Audio)
- [x] 2.2 Bereich „Kennenlernen“ mit Modulen, Fortschritt, Interview; Weiterleitung nach Einrichtung; verifiziert durch E2E mit Test-Modell

## 3. Abschluss

- [ ] 3.1 Spec-Szenarien abgleichen, `openspec validate rampup-und-sprache --strict`, CI grün, Reviews bearbeitet
