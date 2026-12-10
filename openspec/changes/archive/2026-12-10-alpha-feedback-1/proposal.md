# Proposal

## Why

Der erste Alpha-Test (2026-12-10, Issues #24–#30) zeigte: Die Kernabläufe funktionieren, aber an mehreren Stellen bleibt eine nicht-technische Nutzerin hängen. „Merk dir“ landet als Aufgabe statt im Wissen, die KI behauptet im Kennenlernen Dinge, die sie nicht getan hat, und die meistgewünschte Funktion (Aufgaben per Sprache) ist mit Claude still ausgegraut. Diese Befunde müssen vor dem Pilot behoben sein.

Meilenstein: **Pilot** (Nacharbeit aus dem Alltagstest, vor `pilot-vorbereitung`-Abschluss).

## What Changes

- **Kennenlernen (#24):** Der Familienkompass wird dem Interview als Kontext mitgegeben statt per Tool gelesen. Damit kann die KI nicht mehr behaupten, ihn gelesen zu haben, ohne es getan zu haben. Platzhalter lädt offen zum Erzählen ein statt „Schreiben Sie ‚Hallo‘“. Modulthema „Kalender & Briefing“ wird konkret formuliert.
- **„Merk dir“ (#25):** Die KI legt bei „Merk dir“/„Notier dir“ eine Notiz im Wissen an, keine Aufgabe. Ihre Antwort nennt, wo etwas gespeichert wurde.
- **Wissen-Suche (#26):** Fehler nachstellen und beheben; Treffer öffnen die Notiz beim Klick (Test sichert das ab).
- **Spracheingabe mit Anthropic (#27):** Der Hinweis, dass Anthropic keine Spracheingabe kann, steht sichtbar neben dem Mikrofon (nicht nur als Tooltip eines deaktivierten Buttons) und nennt den Ausweg (OpenAI oder Gemini in den Einstellungen). Auch die Anbieterwahl in der Einrichtung erwähnt das.
- **Gemini-Key-Test (#28):** Mit aktuellem Log nachstellen und Ursache beheben; falls es ein ungeklärter Fehlertyp ist, bekommt er eine eigene verständliche Meldung.
- **Notion: erledigte Aufgaben (#29):** Ursache klären, warum der Connector nur offene Aufgaben fand; erledigte Aufgaben bleiben in der Notion-Datenbank sichtbar mit „Erledigt“ angehakt.
- **Aufgaben per Sprache/Chat zuerst, freundlicher Ton (#30):** Das Dashboard bekommt oben eine Eingabezeile mit Mikrofon („Was steht an?“), die den Text an den Chat übergibt. Begrüßung mit Namen und Tageszeit; Leerzustände laden zum Handeln ein.

Nicht im Scope:
- Spracheingabe über einen zweiten Anbieter-Key oder lokale Transkription, solange Anthropic aktiv ist (offene Frage in design.md).
- Suche in den Einstellungen.
- Neues visuelles Design über Begrüßung, Texte und die Dashboard-Eingabe hinaus.

## Capabilities

### New Capabilities
- keine

### Modified Capabilities
- `rampup`: Kompass als Kontext im Interview, einladender Einstieg, konkrete Modulthemen.
- `chat`: „Merk dir“ speichert ins Wissen; Antwort nennt den Speicherort.
- `knowledge-vault`: Suchtreffer öffnen die Notiz.
- `voice-input`: sichtbarer Hinweis mit Ausweg bei Anthropic.
- `tasks`: Eingabezeile auf dem Dashboard, Begrüßung.

`mobile-family-access` liegt noch im offenen Change `mobiler-familienzugriff`; das Verhalten (erledigte Aufgaben bleiben sichtbar) wird dort geprüft, ohne neue Anforderung, da die Spezifikation es schon verlangt. Gemini (#28) ist ein Fehler gegen die bestehende `llm-provider`-Spezifikation.

## Impact

- `resources/prompts/skills/rampup-interviewer.md`, `resources/prompts/chief-of-staff.md`, `src/main/chat/index.ts` (Kompass einbetten), `src/shared/rampup.ts`.
- `src/renderer/src/features/rampup.tsx`, `mic-button.tsx`, `onboarding.tsx`, `knowledge.tsx`, `dashboard.tsx`, `chat.tsx`.
- `src/main/notion/sync.ts`, `src/main/ai/errors.ts` je nach Befund.
- Neue Daten verlassen den Rechner nicht: der Kompass ging schon bisher per Tool ans Modell, jetzt direkt im Systemprompt. Keine Änderung an `site/datenschutz.html`.
