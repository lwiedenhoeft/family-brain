## 1. Kennenlernen (#24)

- [ ] 1.1 `systemPrompt()` hängt im Kennenlernen den aktuellen Familienkompass (gekürzt) an; Unit-Test: Kompass-Text steht im Prompt, Obergrenze greift
- [ ] 1.2 `rampup-interviewer.md`: Lese-Anweisung entfernen, Regel „nie behaupten, etwas gelesen/gespeichert zu haben, was nicht geschehen ist“ ergänzen
- [ ] 1.3 Platzhalter in `rampup.tsx` einladend formulieren, ohne „Hallo“-Aufforderung
- [ ] 1.4 Modulthemen in `src/shared/rampup.ts` als konkrete Beispielfragen; Thema „Kalender & Briefing“ neu

## 2. Merken und Wissen (#25, #26)

- [ ] 2.1 `chief-of-staff.md`: Regel „Merk dir/Notier dir → Notiz; Aufgabe nur bei zu Erledigendem; Speicherort in der Antwort nennen“; Unit-Test auf die Regel
- [ ] 2.2 Wissen-Suche nachstellen (Suche → Treffer klicken); Ursache beheben
- [ ] 2.3 E2E: Notiz anlegen, suchen, Treffer klicken → Notiz offen

## 3. Spracheingabe-Hinweis (#27)

- [ ] 3.1 `mic-button.tsx`: sichtbarer Hinweis unter dem deaktivierten Mikrofon mit Link zu den Einstellungen
- [ ] 3.2 Einrichtung: Zusatzzeile bei Anthropic „Spracheingabe nicht verfügbar“
- [ ] 3.3 E2E-/Komponententest: Anthropic aktiv → Hinweis sichtbar

## 4. Gemini (#28)

- [ ] 4.1 Key-Test mit Gemini auf aktuellem `main` nachstellen, Log auswerten
- [ ] 4.2 Ursache beheben (Fehlerklassifikation oder Modellname) mit Test

## 5. Notion (#29)

- [ ] 5.1 Datenbank-Beschreibung und Einstellungen-Hinweis: Notion zeigt offene Aufgaben und erledigte der letzten 14 Tage (ab Verbindung)
- [ ] 5.2 Issue #29 mit Erklärung schließen oder in Folge-Change überführen

## 6. Dashboard (#30)

- [ ] 6.1 Begrüßung mit Tageszeit und Profilnamen; Unit-Test für die Tageszeit-Grenzen
- [ ] 6.2 Eingabezeile „Was steht an?“ mit Mikrofon; Abschicken übergibt an die Chat-Sitzung und wechselt zum Chat
- [ ] 6.3 E2E mit Testmodell: Eingabe auf dem Dashboard → Aufgabenvorschlag im Chat
- [ ] 6.4 Leerzustände (Aufgaben, Wissen, Dashboard) als Einladung zum Handeln formulieren

## 7. Abschluss

- [ ] 7.1 `npm run typecheck`, `npm test`, `npm run test:e2e` grün
- [ ] 7.2 `docs/alpha-test.md` für Test 2 aktualisieren (Merken, Dashboard-Eingabe, Gemini)
