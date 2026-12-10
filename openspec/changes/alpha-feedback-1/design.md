## Context

Erster Alpha-Test am 2026-12-10 auf dem Entwicklungsrechner (`npm run dev:alpha`), Anbieter Claude, Befunde als Issues #24–#30. Die Ursachen wurden im Code vorgeprüft:

- **#24:** `resources/prompts/skills/rampup-interviewer.md` weist die KI an, den Kompass per `wissen_lesen` zu lesen. Das Modell antwortet teils vor dem Tool-Aufruf („habe ich gelesen“) und korrigiert sich später. Platzhalter in `rampup.tsx`: „… Schreiben Sie „Hallo“, um zu beginnen.“ Modulthemen liegen in `src/shared/rampup.ts`.
- **#25:** `chief-of-staff.md` regelt Notizen nur allgemein („Dauerhaftes Wissen speicherst du nur über `notiz_anlegen` …“); „Merk dir“ ist nicht genannt, Claude wählte `aufgabe_anlegen`.
- **#26:** Wahrscheinlich Folge von #25 (gesuchte Notiz existierte nicht). Die Trefferliste in `knowledge.tsx` hat Klick-Handler; Nachstellen nötig.
- **#27:** `mic-button.tsx` deaktiviert bei Anthropic, Erklärung nur per `title` (Tooltip; auf deaktivierten Buttons oft nicht sichtbar).
- **#28:** Log zeigt 400er mit abgeschnittenem Text (vor #22). Ein ungültiger Gemini-Key würde als `invalid-key` erkannt, also war es etwas anderes.
- **#29:** Gewolltes Verhalten von `mobiler-familienzugriff`: Nur offene Aufgaben werden nach Notion exportiert; schon verknüpfte erledigte bleiben 14 Tage (`KEEP_DONE_DAYS`). Vor dem Verbinden erledigte Aufgaben erscheinen nie in Notion.

## Goals / Non-Goals

**Goals:**
- Jeder Befund ist behoben oder bewusst als gewollt erklärt.
- Prompt-Verhalten (#24, #25) ist mit dem Testmodell als E2E- oder Unit-Test abgesichert, soweit deterministisch prüfbar.

**Non-Goals:**
- Spracheingabe trotz Anthropic (zweiter Key, lokale Transkription).
- Neues Designsystem; nur Texte, Begrüßung und Dashboard-Eingabe.

## Decisions

1. **Kompass als Kontext statt Tool-Aufruf (#24).** `systemPrompt()` hängt im Kennenlernen den aktuellen `familienkompass.md` an (gekürzt auf eine feste Obergrenze, z. B. 8 000 Zeichen). Die Anweisung „lies zu Beginn den Kompass“ entfällt, plus Regel „Behaupte nie, etwas gelesen oder gespeichert zu haben, was nicht geschehen ist.“ Alternative „Tool erzwingen (`toolChoice`)“ verworfen: providerabhängig und ein zusätzlicher Roundtrip. Datenschutz: Der Kompass ging schon bisher ans Modell; keine neue Datenweitergabe.
2. **„Merk dir“ im Prompt explizit (#25).** Eine Regel in `chief-of-staff.md`: Merken/Notieren → `notiz_anlegen`/`notiz_aendern`; Aufgabe nur bei etwas zu Erledigendem; Antwort nennt den Speicherort. Unit-Test prüft, dass der Prompt die Regel enthält. Ein Live-Modelltest ist nicht deterministisch, daher manuelle Abnahme im nächsten Alpha-Test.
3. **Hinweis als sichtbarer Text (#27).** Unter dem deaktivierten Mikrofon eine kleine Textzeile mit Link „Einstellungen“ (nutzt vorhandenes `onOpenSettings`). Anbieterwahl in `onboarding.tsx` bekommt bei Anthropic eine Zusatzzeile.
4. **Dashboard-Eingabe übergibt an den Chat (#30).** Die Eingabezeile ruft dieselbe Chat-Sitzung (`useChatSession` in `App.tsx`) auf und wechselt zum Chat. Damit gilt dieselbe Freigabe-Logik. Kein eigener Chat-Pfad auf dem Dashboard. Mikrofon ist dieselbe Komponente.
5. **#29 bleibt Verhalten, Doku wird klarer.** Keine Codeänderung: Notion ist bewusst ein schlanker Spiegel offener Aufgaben (100-Zeilen-Grenze einer Abfrage). Die Beschreibung der Notion-Datenbank und der Hinweis in den Einstellungen sagen, dass erledigte Aufgaben nur 14 Tage und nur nach Verbindung sichtbar sind. Falls das nicht reicht, folgt ein eigener Change.
6. **#28 erst nachstellen.** Mit einem gültigen Gemini-Key und aktuellem `main` testen; die Ursache entscheidet die Änderung (Fehlerklassifikation in `errors.ts` oder Modellname).

## Risks / Trade-offs

- [Kompass wächst und belastet jeden Interview-Aufruf] → Kürzen auf feste Obergrenze; Module sind kurze Gespräche.
- [Prompt-Regeln wirken nicht bei jedem Modell gleich] → Abnahme mit allen drei Anbietern im nächsten Alpha-Test.
- [Dashboard-Eingabe dupliziert den Chat] → nur Übergabe, keine eigene Verarbeitung.

## Open Questions

- Soll es später Spracheingabe auch mit Anthropic geben (zweiter OpenAI-/Gemini-Key nur für Audio)? Bewusst außerhalb dieses Changes.
