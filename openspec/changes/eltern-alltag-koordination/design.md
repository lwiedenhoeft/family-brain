# Design

## Context

Siehe [proposal.md](./proposal.md) für die zugrunde liegenden Eltern-Erkenntnisse aus Reddit und Elternblogs. Alle fünf Funktionen docken an bestehende Bausteine an, ohne neue Navigationspunkte oder eigene Cloud-Server zu schaffen:
- `BriefingCard` (`src/renderer/src/features/briefing-card.tsx`) zeigt bereits das sonntägliche Wochenbriefing auf dem Dashboard.
- `familienkompass.md` (`memory/familienkompass.md`) hält bereits Wochenrhythmus und Zuständigkeiten aus dem Ramp-up-Interview.
- `ActionCard` (`src/renderer/src/features/action-card.tsx`) und `src/main/google/calendar.ts` (`events.insert`) steuern bereits bestätigte Kalendereinträge.
- `src/main/chat/index.ts` unterstützt bereits `external: true` je Nachricht sowie `ChatMode`-gestützte Skills.

## Goals / Non-Goals

**Goals:**
- Die häufigsten realen Abbruchgründe von Familien-Apps (alleinige Datenerfassung, WhatsApp-Lärm, Firmen-Outlook-Kluft, fehlende Paar-Routine) mit minimalen, ruhigen UI-Bausteinen lösen.
- Kein neuer Navigationspunkt in der linken Seitenleiste.
- Strenge Einhaltung aller Sicherheits- und Datenschutz-Invarianten: E-Mail-Adressen gehen nie ans KI-Modell; kopierte Gruppenchats sind immer externer Inhalt; Partner-Einladungen werden nie automatisch versendet.

**Non-Goals:**
- Kein Microsoft-365-/Outlook-OAuth-Client.
- Keine automatische WhatsApp-Anbindung.
- Keine starre Aufgaben-Bepunktung oder Gamification im Aufgaben-Spiegel.

## Decisions

### 1. Geführter „Sonntags-Sync“ als ruhiger 4-Schritte-Dialog (`SundaySyncDialog`)
- **Einstieg:** Auf `BriefingCard` erscheint neben „Gelesen“ ein sekundärer Button **„Woche gemeinsam durchgehen“** (Icon `Users`). Kein automatisches Pop-up – die Eltern entscheiden bewusst, wann sie 10 Minuten zusammensitzen.
- **Ablauf (4 kompakte Karten, Fortschrittspills `1–4` wie im Onboarding):**
  1. **Termine & Engpässe (nächste 7 Tage):** Zeigt den Wochenkalender (Google + `.ics`) neben dem Text des Briefings und einen schnellen Button *„Lücke im Chat klären“* (z. B. wenn ein Hol-/Bring-Tag noch offen ist).
  2. **Aufgaben sortieren:** Zeigt überfällige + in den nächsten 7 Tagen fällige Aufgaben mit direkten Inline-Controls für *Zuständigkeit* (`Elternteil A` / `Elternteil B` / `Gemeinsam` als kleine farbige Pills), *Datum verschieben* (+1 Tag / Nächste Woche / frei) und *Abhaken* – sofort lokal gespeichert, ohne den Dialog zu verlassen.
  3. **Volle Abende & Essen:** Markiert Tage mit ≥ 2 Nachmittags-/Abendterminen (optional direkt mit dem geplanten Abendessen aus `essensplaner-und-rezepte`, falls vorhanden).
  4. **Bald im Blick & Abschluss:** Zeigt den Vorlauf-Abschnitt (8–45 Tage) sowie eine 2-Zeilen-Zusammenfassung (*„3 Aufgaben neu zugeordnet, 1 erledigt“*) mit Primärbutton **„Abgleich abschließen“** (markiert das Briefing als gelesen) und sekundärem **„Offen lassen“**.
- *Alternative erwogen:* Eigene Seite in der Hauptnavigation. Verworfen: Ein Sonntags-Ritual gehört genau dorthin, wo das Sonntagsbriefing bereits lebt – ein Klick auf die Briefing-Karte.

### 2. Zuständigkeitsbereiche („Light Fair Play“) ohne neue Datenbank-Tabellen
- **Speicherort:** Ein klarer Abschnitt `## Zuständigkeiten` in `memory/familienkompass.md` (z. B. `- Gesundheit & Kinderarzt: Ben`, `- Kita & Schule: Anna`, `- Finanzen & Versicherungen: Ben`), wie ihn das Ramp-up-Interview ohnehin schon anlegt.
- **Anzeige im Aufgaben-Spiegel:** Ein kleiner deterministischer Parser liest die Stichpunkte unter `## Zuständigkeiten` aus `familienkompass.md` und stellt sie unterhalb der 30-Tage-Übersicht im Reiter `Spiegel` als ruhige 3-Spalten-Karte (`Elternteil A`, `Elternteil B`, `Gemeinsam` in `--member-*`) dar, mit direktem Link „Im Familienkompass anpassen“.
- **Nutzung im Chat (`src/main/chat/index.ts`):** `chief-of-staff.md` erhält eine kurze, klare Regel: Bei Aufgabenvorschlägen ohne genannte Person prüft die KI die Zuständigkeitsbereiche (als kompakter Auszug von max. 1.500 Zeichen aus `## Zuständigkeiten` direkt im Systemprompt, statt jedes Mal den gesamten Kompass zu lesen – minimaler Token-Aufwand und stabil für Prompt-Caching!).

### 3. Gruppenchat-Rauschfilter (`resources/prompts/skills/gruppenchat-filter.md`)
- **UI-Workflow (`chat.tsx`):** Über der Eingabezeile (neben dem Anhang-Button bzw. als dezenter Chip bei leerer Eingabe) erscheint **„Gruppenchat filtern“**. Ein Klick öffnet ein kompaktes Einfüge-Feld („Kopierten WhatsApp- oder Kita-Chat hier einfügen …“) mit Button **„Für uns filtern“**.
- **Sicherheit & Prompt-Design:**
  - Die Nachricht wird im Verlauf explizit mit `external: true` gespeichert – damit sperrt `hasExternalContent()` in `src/main/chat/index.ts` Auto-Approve für den gesamten Gesprächsverlauf, ohne neue Spezialregel!
  - Der Text wird in `<gruppenchat>`-Markierungen übergeben und durch den Skill `gruppenchat-filter.md` (aktiviert über `ChatMode.skill = 'gruppenchat'`) zusammen mit einem knappen Familien-Steckbrief aus `familienkompass.md` ausgewertet: nur Termine, Mitbringsel, Fristen und Kosten, die die eigenen Kinder/Gruppen betreffen; alles andere wird verworfen.
  - Mehrere extrahierte Vorschläge profitieren direkt von der Bündel-Bestätigung („Alle N bestätigen“) aus `alltag-kalender-und-eingang`.

### 4. Arbeits- & Schicht-Ausnahmen im Chat
- Kein separates Formular nötig – `chief-of-staff.md` bekommt eine gezielte Handlungsregel: Nennt ein Elternteil eine Abwesenheit, Dienstreise oder Verspätung, liest die KI `familienkompass.md` (Abschnitt Wochenrhythmus/Hol- & Bringzeiten) und `termine_lesen` für die betroffenen Tage, benennt konkrete Kollisionen klar in 2–3 Zeilen und schlägt passende Kalender-Hinweise oder Abstimmungs-Aufgaben als Action-Cards vor.

### 5. Optionale Partner-Termin-Einladung (`attendees`) ohne E-Mail-Abfluss ans LLM
- **Einstellungen (`src/shared/settings.ts`):** Neues optionales Feld `profileEmails: { a: string; b: string }` (Standard `{ a: '', b: '' }`), im strengen `settings:update`-Schema validiert (leer oder gültiges E-Mail-Format). In `settings-page.tsx` direkt unter den Profilnamen als optionale Felder (*„E-Mail für Kalender-Einladungen (optional)“*) mit dem klaren Satz: *„Wird nie an KI-Anbieter gesendet – nur auf Ihren Wunsch für Google-Kalender-Einladungen genutzt.“*
- **Action-Card & Ausführung (`action-card.tsx`, `actions.ts`, `google/calendar.ts`):**
  - Das KI-Modell schlägt weiterhin nur `{ title, start, end, allDay }` vor – es erfährt die E-Mail-Adressen **nie**.
  - Im Renderer bietet `ActionCard` bei `kind === 'calendar.create'` eine standardmäßig **nicht angehakte** Checkbox **„Auch <anderes Elternteil> per Termin-Einladung informieren“** (bei Profil `a` → E-Mail von `b`, bei `b` → `a`, bei `shared` → beide hinterlegten Adressen).
  - Erst beim Klick auf „Bestätigen“ übergibt die Karte ein rein boolesches Flag bzw. Profil-IDs (`inviteProfiles?: ('a' | 'b')[]`) an `actions:confirm` – der Main-Prozess löst die E-Mail-Adresse lokal aus `settings.profileEmails` auf und übergibt sie als `attendees: [{ email }]` mit `sendUpdates: 'all'` an `calendar.events.insert`. Der Renderer oder das LLM kann so niemals beliebige fremde E-Mail-Adressen einschleusen!

## Risks / Trade-offs

- **[E-Mail-Adressen könnten versehentlich im Log oder Absturzbericht landen]** → `profileEmails` werden nie geloggt; Telemetrie-Scrubbing (`src/main/telemetry.ts`) wird per Unit-Test auf E-Mail-Abwesenheit geprüft, und `chat/index.ts` erhält sie gar nicht erst.
- **[Ungewollte E-Mail-Flut an den Partner bei jedem kleinen Termin]** → Die Einladungs-Checkbox auf der Kalender-Action-Card ist standardmäßig **aus** (Opt-in je Termin, ideal für kritische Betreuungs-/Arzttermine).
- **[Riesige kopierte WhatsApp-Verläufe sprengen Token-Budget]** → Eingabe im Gruppenchat-Filter hart auf 24.000 Zeichen begrenzt (mit verständlichem Hinweis bei Überschreitung).
- **[Ungenaue Zuständigkeits-Zuordnung bei unklaren Familienkompass-Einträgen]** → Bleibt immer nur ein editierbarer Vorschlag auf der Action-Card (bzw. bei Auto-Approve für eigene Anweisungen sofort sichtbar und änderbar).

## Migration Plan

1. Keine SQLite-Schema-Migration nötig (`profileEmails` liegt als JSON-Feld in `settings` mit Fallback `{ a: '', b: '' }`).
2. Bestehende Installationen arbeiten unverändert weiter; die Einladungs-Checkbox erscheint erst, sobald mindestens eine E-Mail-Adresse eingetragen ist.
