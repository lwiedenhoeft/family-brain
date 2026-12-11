# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Umfang. Die App besitzt bereits sechs linke Navigationspunkte (`App.tsx`), die Designsystem-Tokens (`--member-a/b/shared`, `--cal-1..4`, `panel`, `Badge`, `ConfirmDialog`, `note-prose`), SQLite-Aufgaben inkl. `doneAt` (`src/main/db/schema.ts`), den Markdown-Vault (`familienkompass.md`, `wissen/`) und optionalen Notion-MCP-Sync (`src/main/notion/`).

## Goals / Non-Goals

**Goals:**
- Vier alltagsstarke Funktionen einführen, ohne die linke Hauptnavigation zu überladen (0 neue Navigationspunkte in diesem Change).
- Wiederverwendbare Listen sauber von fälligen Aufgaben trennen (kleines Datenmodell, klare UX).
- Betreuungsblatt 100 % lokal, sicher gegen HTML-Injection und sofort druckbar im Stil „Warmes Papier & Tannengrün“.
- Tafel-Modus als ruhigen, aus 2–3 Metern lesbaren Küchen-Bildschirm gestalten, der sich selbst aktuell hält.

**Non-Goals:**
- Keine neue Tabellenstruktur für Aufgaben (Aufgaben-Spiegel rechnet direkt auf bestehenden `tasks`-Zeilen).
- Kein Online-Link oder externer PDF-Dienst für das Betreuungsblatt.
- Keine Touch-/Bearbeitungsfunktionen im Tafel-Modus (reiner Lese- und Überblicksmodus).

## Decisions

### 1. Informationsarchitektur im Bereich „Aufgaben“: Radix-Tabs (`Aufgaben` | `Listen` | `Spiegel`)
Statt neuer Top-Level-Einträge in der linken Seitenleiste erhält `tasks-page.tsx` oben eine ruhige, barrierefreie Radix-`Tabs`-Leiste (Primitiv `tabs.tsx` aus `shadcn/ui`, Stil passend zum segmentierten Profil-Wechsler):
- **Aufgaben:** Bisherige Aufgaben- & Routinen-Verwaltung unverändert.
- **Listen:** Zweispaltige Master-Detail-Ansicht analog zu `knowledge.tsx`:
  - Links (`w-64 panel`): Fix oben die **Einkaufsliste** (mit Zähler offener Einträge), darunter **Packlisten** (mit Badge „Packliste“) + kleines Eingabefeld „Neue Packliste …“.
  - Rechts (`flex-1 panel`): Schnelleingabe oben („Eintrag hinzufügen …“, Enter fügt direkt an), Checkliste mit großen Klickflächen (`min-h-10`), abgehakte Einträge sanft ausgegraut am Listenende. Aktionsleiste oben rechts: bei Einkaufsliste **„Erledigte leeren“**, bei Packlisten **„Alle Häkchen zurücksetzen“** (mit ruhiger Bestätigung nur beim Löschen einer Liste, nicht beim Zurücksetzen).
- **Spiegel:** Maximal ruhige, unaufgeregte `panel`-Karte (`max-w-3xl`):
  - Kopfbereich: „Aufgaben der letzten 30 Tage“ + Umschalter „Erledigt“ / „Aktuell offen“.
  - Drei horizontale Balken (Elternteil A in `--member-a`, Elternteil B in `--member-b`, Gemeinsam in `--member-shared`) mit klarer absoluter Zahl und prozentualem Anteil (`tabular-nums`), darunter eine kompakte Auflistung der häufigsten erledigten Routinen.
  - Bewusst **keine** Ampeln, Bewertungen, Punkte oder „Gewinner“-Sprache.
- *Alternative erwogen:* Eigene Navigationspunkte für „Listen“ und „Spiegel“. Verworfen: Die schmale 96-px-Seitenleiste soll höchstens 7 ruhige Haupteinträge behalten (inkl. späterem „Essen“); Aufgaben, Listen und Aufgaben-Verteilung gehören gedanklich zusammen.

### 2. Datenmodell für Listen (`checklists` & `checklist_items`)
- Eigene Tabellen statt Missbrauch von `tasks` (Aufgaben tragen Fälligkeiten, Zuständigkeit und 4 Wiederholungsmuster; Listen sind flache, wiederverwendbare Sammel-Einträge ohne Fälligkeit).
- Beim ersten Start (bzw. per Migration/Seed in `createChecklistStore`) existiert automatisch eine Standard-Liste `{ title: 'Einkaufsliste', kind: 'shopping' }`, die nicht gelöscht werden kann.
- Neue Action-Art `checklist.add` in `src/main/chat/actions.ts` (`{ listId, items: string[] }`) folgt exakt denselben `decideApproval`-Regeln wie `task.create`.
- Optionaler Notion-Sync der Einkaufsliste: Neue boolesche Einstellung `notionSyncShopping: boolean` (Standard `false`) in `src/shared/settings.ts`. Synchronisiert nur Einträge der Standard-Einkaufsliste (Text + Erledigt) in eine zweite Notion-Datenbank „Family Brain – Einkaufsliste“ über den bestehenden Notion-MCP-Client. Zurückgelesene Einträge erhalten `external = true`, sodass `listen_auflisten` im Chat `externalRead = true` setzt.

### 3. Betreuungsblatt: Lokale HTML-Vorlage + verstecktes Electron-`BrowserWindow` (`printToPDF`)
- **UI-Workflow:** In `knowledge.tsx` liegt oben neben „Neue Notiz“ bzw. in der Aktionsleiste der Button **„Betreuungsblatt erstellen“** (Icon `FileText`). Er öffnet einen ruhigen Dialog (`max-w-4xl`, links Auswahl-Spalte, rechts Live-Vorschau im A4-Seitenverhältnis):
  - Links:
    - Überschrift/Anlass (z. B. „Wochenende bei Oma & Opa“, optional)
    - Checkbox-Liste der `##`-Abschnitte aus `familienkompass.md` (z. B. Notfallkontakte, Allergien, Rhythmus – sinnvoll vorausgewählt)
    - Optionale Zusatz-Notizen aus `wissen/` (z. B. `arzt.md`)
    - Kalender-Auswahl: „Keine Termine“ / „Heute“ / „Nächste 2 Tage“ / „Nächste 3 Tage“
  - Rechts: Sofort aktualisierte, saubere Vorschau im Stil „Warmes Papier & Tannengrün“ (Druck-optimiert mit hohem Kontrast auf weißem Papier).
  - Fußzeile: **„Drucken“** und **„Als PDF speichern“**.
- **Technik (`src/main/handout/index.ts`):**
  - Baut aus den ausgewählten Markdown-Abschnitten und Terminen ein vollständig lokal erzeugtes HTML-Dokument (Markdown-Subset sicher zu HTML gerendert mit striktem HTML-Escaping – kein `innerHTML` fremder Tags, keine externen URLs, CSP `default-src 'none'; style-src 'unsafe-inline'`).
  - Lädt das Dokument über `data:text/html;charset=utf-8,...` in ein verstecktes, gehärtetes `BrowserWindow` (`sandbox: true`, `nodeIntegration: false`, `javascript: false` per CSP) und ruft `webContents.printToPDF({ pageSize: 'A4', printBackground: true })` bzw. `webContents.print()` auf. Danach wird das Hilfsfenster sofort geschlossen (`destroy()`).
  - *Alternative erwogen:* `pdfkit` oder `jsPDF` als neue Abhängigkeit. Verworfen: Electron bringt Chromium-Layout + perfekte typografische Druckausgabe bereits ohne zusätzliche Abhängigkeit mit.

### 4. Tafel-Modus (`AmbientBoard`): Ruhiger Vollbild-Küchenschirm
- **Einstieg & Ausstieg:**
  - Dezenter Icon-Button in der Kopfzeile (`Maximize2` / Tooltip „Tafel-Modus (F11)“) links neben dem Profil-Wechsler.
  - Schaltet über IPC `window:setFullscreen(true)` (optional, mit Fallback auf In-Window-Vollansicht für Tests) und rendert `AmbientBoard` als Vollflächen-Ansicht.
  - Ausstieg über `Esc`, `F11` oder einen ruhigen, kontrastarmen Button „Tafel schließen“ oben rechts.
- **Layout (`1200 × 800` bis `1920 × 1080`):**
  - Kopfband: Sehr große Uhrzeit (`text-4xl font-bold tabular-nums`) + Datum rechts daneben, optional kompakt „Heute auf dem Tisch: …“ (falls Essensplan-Change aktiv und Eintrag für heute existiert).
  - Hauptbereich (2-Spalten-Raster, `gap-6`, `p-8`):
    - Links (~65 %): `WeekView` in vergrößerter, luftiger Darstellung (heutige Spalte klar in `--accent` / `--primary` betont, Kalender-Palette `--cal-1..4`).
    - Rechts (~35 %): Gestapelte `panel`-Karten für **Überfällig** (nur sichtbar wenn > 0, in `--destructive`), **Heute fällig** (ohne Lösch-Buttons, reiner Überblick) und **Wochenbriefing** (falls vorhanden und nicht abgehakt, kompakt gekürzt).
  - Aktualisierung: 60-s-Intervall ruft `calendar:week`, `tasks:dueBuckets` und `briefing:latest` neu ab (zusätzlich zu `useFocusSync`); keine Schreib- oder Löschkontrollen sichtbar.

## Risks / Trade-offs

- **[HTML-/XSS-Risiko beim PDF-Rendern von Notizen/Termintiteln]** → Strikte HTML-Maskierung aller Textknoten, eigener kleiner Markdown-zu-HTML-Renderer (nur Überschriften, Listen, Absätze, Fett/Kursiv) und CSP `default-src 'none'; style-src 'unsafe-inline'` im versteckten Druckfenster + Unit-Test mit `<script>`/`<img onerror>`-Payload.
- **[Aufgaben-Spiegel könnte wie Leistungsdruck zwischen Eltern wirken]** → Neutrale, nüchterne Formulierung („Aufgaben der letzten 30 Tage“), keine Bewertungen/Prozentziele, und „Gemeinsam“ steht gleichberechtigt neben beiden Profilen.
- **[Veraltete Daten im dauerhaft offenen Tafel-Modus über Mitternacht]** → 60-s-Timer prüft Tageswechsel und lädt Termine, Aufgaben und Briefing automatisch nach.
- **[Komplexität des optionalen Einkaufslisten-Notion-Syncs]** → Standardmäßig aus und als eigener, gekapselter Schritt am Ende der Tasks, sodass lokale Listen auch komplett unabhängig funktionieren.

## Migration Plan

1. Drizzle-Migration (`npm run db:generate -- --name checklists`) legt `checklists` und `checklist_items` an; `createChecklistStore` legt bei Bedarf die Standard-Einkaufsliste an.
2. Bestehende Aufgaben bleiben unverändert; `tasks:stats` wertet vorhandene `doneAt`-Einträge sofort aus.
3. Rücknahme: Neue Tabellen sind vollständig isoliert von bestehenden Kernfunktionen.
