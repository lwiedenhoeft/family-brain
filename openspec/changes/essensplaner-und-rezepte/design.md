# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Umfang. Die App verfügt bereits über den Markdown-Vault (`src/main/vault/`), multimodale Chat-Uploads (`src/main/chat/uploads.ts`), den Familienkompass (`memory/familienkompass.md`), die Wochenansicht (`WeekView`) und – aus `familien-listen-und-ueberblick` – die lokale Einkaufsliste (`checklists`).

Aktuell lässt `src/main/vault/paths.ts` ausschließlich `familienkompass.md` und Dateien direkt unter `wissen/<slug>.md` zu. Für eine klare Trennung von Rezepten und Alltagsnotizen wird gezielt ein einziger Unterordner `wissen/rezepte/<slug>.md` freigeschaltet (keine beliebige Verschachtelungstiefe, damit Pfadprüfung und `.history/` einfach und sicher bleiben).

## Goals / Non-Goals

**Goals:**
- Eine ruhige, alltagstaugliche Seite „Essen“, die sowohl komplett manuell (ohne KI) als auch mit den vier multimodalen KI-Workflows funktioniert.
- Rezepte als lesbare, menschlich editierbare Markdown-Dateien mit klarem Standard-Aufbau (kein proprietäres JSON-Rezeptformat).
- Sichere Extraktion fremder Rezept-Websites im Main-Prozess (SSRF-Schutz, HTML-Entfernung, Prompt-Injection-Schutz).
- Reibungslose Übergabe fehlender Zutaten in die Einkaufsliste.

**Non-Goals:**
- Keine beliebige Ordner-Hierarchie im Wissens-Vault (nur `wissen/` und `wissen/rezepte/`).
- Kein automatisches Nachladen von Rezept-Bildern aus dem Internet (CSP `default-src 'self'` und Datenschutz bleiben streng gewahrt).
- Kein Nährwert- oder Vorrats-Tracking.

## Decisions

### 1. UI-Architektur der Seite „Essen“ (`meals-page.tsx`, Designsystem-konform)
- **Navigation:** Genau ein neuer linker Navigationspunkt **„Essen“** (`UtensilsCrossed`) zwischen „Aufgaben“ und „Wissen“. Insgesamt 7 Einträge (`Dashboard`, `Chat`, `Aufgaben`, `Essen`, `Wissen`, `Kennenlernen`, `Einstellungen`) passen bequem ohne Scrollen in die 800-px-Standardhöhe.
- **Kopf-Aktionsleiste (ruhige `panel`-Karte oben, `max-w-6xl`):**
  - Vier klare Aktions-Buttons (mit lucide-Icons, max. 1 Primärbutton):
    1. **„Woche mit KI planen“** (Primärbutton) → wechselt in den Chat mit vorkonfiguriertem Essensplan-Kontext (liest Kompass + 7-Tage-Kalender + bestehende Kita-Einträge).
    2. **„Kühlschrank-Foto“** (Outline) → öffnet Datei-Auswahl (JPEG/PNG/WebP), legt das Foto in den Chat und startet den Reste-Vorschlag.
    3. **„Kita-Speiseplan“** (Outline) → öffnet Datei-Auswahl (Foto/PDF), legt ihn in den Chat mit dem Kita-Extraktions-Hinweis.
    4. **„Rezept importieren“** (Outline) → öffnet einen kleinen Dialog mit zwei Wegen: *Link einfügen (`https://…`)* oder *Rezept-Foto wählen*.
- **7-Tage-Essensraster (Mitte, `grid-cols-7` analog zu `WeekView`):**
  - Dieselben Tagesköpfe (`Mo 12.12.` …, heutiger Tag in `--accent` mit `--primary`-Überschrift).
  - Jede Tagesspalte hat zwei ruhige Slots:
    - **Mittag** (dezentes Badge „Kita“ in `--muted`, wenn `source === 'kita'`, sonst normaler Text).
    - **Abend** (Hauptslot der Familie, hervorgehoben als kleine weiße Karte).
  - Klick auf einen Slot öffnet ein kompaktes Inline-Popover/Dialog zum manuellen Eintragen, Auswählen eines bestehenden Rezepts aus `wissen/rezepte/`, oder Löschen.
- **Wochen-Einkauf & Rezept-Schublade (unten):**
  - Knopf **„Zutaten der Woche auf Einkaufsliste“** sammelt alle Zutaten-Zeilen (`## Zutaten`) der verknüpften Wochen-Rezepte, zeigt eine kompakte Check-Liste („Haken entfernen bei allem, was schon da ist“) und schreibt die bestätigten Einträge lokal in die Einkaufsliste.
  - Darunter eine ruhige 3-spaltige Kachel-Leiste der gespeicherten Rezepte (Suche + Klick öffnet die Rezept-Notiz inkl. eigenem „Zutaten auf Einkaufsliste“-Button).
- **Dashboard & Tafel-Modus:**
  - Nur wenn für das heutige Datum ein Abend- oder Familien-Mittagsgericht existiert, erscheint auf dem Dashboard über bzw. neben der Wochenansicht (und im Kopfband des Tafel-Modus) ein einzeiliger Chip mit `UtensilsCrossed`-Icon: *„Heute auf dem Tisch: Ofengemüse“*.

### 2. Rezept-Markdown-Konvention & Zutaten-Extraktion
Importierte und per KI angelegte Rezepte unter `memory/wissen/rezepte/<slug>.md` folgen einer klaren, für Menschen sofort lesbaren Struktur:
```markdown
# Linsensuppe

Zeit: ca. 30 Min. · Portionen: 4

## Zutaten
- 250 g rote Linsen
- 2 Möhren
- 1 Dose gehackte Tomaten

## Zubereitung
1. …
```
- *Vorteil:* `meals:addIngredientsToShopping` kann die Bullet-Zeilen unter `## Zutaten` rein deterministisch lokal parsen – **ohne zusätzlichen LLM-Aufruf** (spart Token und funktioniert offline!).

### 3. Sicherer Rezept-URL-Import (`src/main/meals/recipe-fetch.ts`)
- Nutzt dieselbe SSRF-Prüflogik wie `.ics`-Feeds (`https://` only, DNS-Prüfung gegen private/Loopback-IPs, max. 3 manuelle Redirects mit erneuter Prüfung, 2-MB-Limit, 15 s Timeout).
- Extrahiert bevorzugt strukturiertes JSON-LD (`@type: "Recipe"` aus `<script type="application/ld+json">`, von fast allen deutschen Rezeptseiten wie Chefkoch, Eat Smarter, Gaumenfreundin, Emmi kocht einfach unterstützt) – deutlich kompakter, sauberer und weniger anfällig für Werbung/Navigationsmüll.
- Fallback ohne JSON-LD: reines HTML-Text-Stripping (ohne `<script>`/`<style>`/`<nav>`), hart auf 12.000 Zeichen gekappt.
- Der extrahierte Rohtext wird im Chat strikt als externer Inhalt (`external: true`) an den Skill `essensplaner.md` übergeben; die erzeugte Rezept-Notiz landet immer als bestätigungspflichtige Action-Card (`vault.create` mit Ziel `wissen/rezepte/<titel>`).

### 4. Skill `resources/prompts/skills/essensplaner.md` & Chat-Tools
- Neue Chat-Tools:
  - `essensplan_lesen(von, bis)` – liest aktuelle Einträge (markiert `externalRead = true`, wenn Einträge aus Kita-Speiseplänen stammen).
  - `essensplan_vorschlagen(eintraege)` – schlägt einen oder mehrere `meal.set`-Einträge als Action-Card vor (nie Auto-Approve bei externem Kontext).
  - `rezept_anlegen(titel, inhalt, zusammenfassung)` – schlägt eine Notiz in `wissen/rezepte/` als Action-Card vor.
- Der Skill `essensplaner.md` wird automatisch aktiviert, wenn der Chat aus der Seite „Essen“ gestartet wird (analog zu `rampupModule` über ein kleines `ChatMode`-Feld `skill?: 'essensplaner'`), damit der allgemeine `chief-of-staff.md`-Systemprompt im normalen Chat kurz und token-sparsam bleibt!

## Risks / Trade-offs

- **[Rezept-Websites blockieren automatisierte Abrufe (403/Bot-Schutz)]** → Klare deutsche Meldung (*„Diese Website lässt keinen direkten Abruf zu – machen Sie einfach einen Screenshot oder kopieren Sie das Rezept in den Chat.“*). Kein Umgehen von Anti-Bot-Sperren oder CAPTCHAs.
- **[Zutaten-Doppelungen beim Hinzufügen mehrerer Wochen-Rezepte]** → Die Abhaken-Vorschau vor dem Schreiben in die Einkaufsliste gruppiert identische Einträge und erlaubt dem Nutzer das schnelle Abwählen vorhandener Vorräte.
- **[Pfad-Sicherheit im Vault bei Einführung von `wissen/rezepte/`]** → `safeNotePath` und `noteIdFor` in `src/main/vault/paths.ts` erlauben explizit nur `familienkompass.md`, `wissen/<slug>.md` und `wissen/rezepte/<slug>.md` (keine weiteren Unterordner, kein `..`, keine Symlinks), abgesichert durch eigene Path-Traversal-Unit-Tests.
- **[Abhängigkeit von `familien-listen-und-ueberblick` für Einkaufsliste]** → Falls `essensplaner-und-rezepte` vor `checklists` umgesetzt würde, wäre die Einkaufslisten-Schaltfläche nicht nutzbar; Reihenfolge daher klar nach `familien-listen-und-ueberblick`.

## Migration Plan

1. Drizzle-Migration (`npm run db:generate -- --name meal-plan`) legt `meal_entries` an.
2. `createVault` legt `memory/wissen/rezepte/` bei Bedarf automatisch an (`mkdirSync`) und indexiert bestehende Dateien in `notes_fts`.
3. Rücknahme: `meal_entries` ist isoliert; Dateien in `memory/wissen/rezepte/` bleiben normale Markdown-Dateien.
