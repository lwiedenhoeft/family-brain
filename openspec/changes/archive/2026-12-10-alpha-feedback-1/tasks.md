## 1. Kennenlernen (#24)

- [x] 1.1 `systemPrompt()` hängt im Kennenlernen den aktuellen Familienkompass (gekürzt) an; Unit-Test: Kompass-Text steht im Prompt, Obergrenze greift
- [x] 1.2 `rampup-interviewer.md`: Lese-Anweisung entfernen, Regel „nie behaupten, etwas gelesen/gespeichert zu haben, was nicht geschehen ist“ ergänzen
- [x] 1.3 Platzhalter in `rampup.tsx` einladend formulieren, ohne „Hallo“-Aufforderung
- [x] 1.4 Modulthemen in `src/shared/rampup.ts` als konkrete Beispielfragen; Thema „Kalender & Briefing“ neu

## 2. Merken und Wissen (#25, #26)

- [x] 2.1 `chief-of-staff.md`: Regel „Merk dir/Notier dir → Notiz; Aufgabe nur bei zu Erledigendem; Speicherort in der Antwort nennen“; Unit-Test auf die Regel
- [x] 2.2 Wissen-Suche nachstellen (Suche → Treffer klicken); Ursache beheben (Befund: Suche und Klick funktionieren; die Notiz fehlte, weil „Merk dir“ eine Aufgabe anlegte → durch 2.1 behoben)
- [x] 2.3 E2E: Notiz anlegen, suchen, Treffer klicken → Notiz offen

## 3. Spracheingabe-Hinweis (#27)

- [x] 3.1 `mic-button.tsx`: sichtbarer Hinweis unter dem deaktivierten Mikrofon mit Link zu den Einstellungen
- [x] 3.2 Einrichtung: Zusatzzeile bei Anthropic „Spracheingabe nicht verfügbar“
- [x] 3.3 E2E-/Komponententest: Anthropic aktiv → Hinweis sichtbar

## 4. Gemini (#28)

- [x] 4.1 Key-Test mit Gemini auf aktuellem `main` nachstellen, Log auswerten
- [x] 4.2 Ursache beheben (Befund: die 400er waren der erste Ping mit `thinkingLevel: minimal`, den `gemini-flash-latest` ablehnt; der Fallback-Ping lief danach, sein Ergebnis wurde aber nicht geloggt. Jetzt loggt jeder bekannte Fehlertyp eine Zeile ohne Inhalt, Test in `errors.test.ts`)

## 5. Notion (#29)

- [x] 5.1 Datenbank-Beschreibung und Einstellungen-Hinweis: Notion zeigt offene Aufgaben und erledigte der letzten 14 Tage (ab Verbindung)
- [x] 5.2 Issue #29 mit Erklärung schließen oder in Folge-Change überführen (PR schließt #29 mit Erklärung)

## 6. Dashboard (#30)

- [x] 6.1 Begrüßung mit Tageszeit und Profilnamen; Unit-Test für die Tageszeit-Grenzen
- [x] 6.2 Eingabezeile „Was steht an?“ mit Mikrofon; Abschicken übergibt an die Chat-Sitzung und wechselt zum Chat
- [x] 6.3 E2E mit Testmodell: Eingabe auf dem Dashboard → Aufgabenvorschlag im Chat
- [x] 6.4 Leerzustände (Aufgaben, Wissen, Dashboard) als Einladung zum Handeln formulieren

## 7. Abschluss

- [x] 7.1 `npm run typecheck`, `npm test`, `npm run test:e2e` grün
- [x] 7.2 `docs/alpha-test.md` für Test 2 aktualisieren (Merken, Dashboard-Eingabe, Gemini)
