# Proposal

## Why

„Was kochen wir heute?“ gehört zu den größten täglichen Mental-Load-Treibern in Familien. Wettbewerber wie **familymind**, **FamLife**, **Nori** und **Kinhold** heben sich von klassischen Wochenplanern genau durch drei multimodale KI-Kniffe ab: Kochen aus einem Kühlschrank-Foto, Vermeiden von Doppelungen durch den Kita-/Schul-Speiseplan sowie schneller Rezept-Import per Foto oder Link direkt in die Einkaufsliste. Die Projektbeschreibung (`projektbeschreibung_family_brain.md` §9) sieht den Skill `essensplaner.md` bereits für v2 vor – mit der vorhandenen multimodalen KI-Schicht, dem Familienkompass und der Einkaufsliste lässt er sich sauber und lokal-first umsetzen.

Meilenstein: **Später / v2** (Ausbau nach M3, aufbauend auf `designsystem` und `familien-listen-und-ueberblick` für die Einkaufsliste).

## What Changes

- **Neuer Bereich „Essen“ in der Hauptnavigation (7. und letzter Haupteintrag):**
  - Ruhige 7-Tage-Wochenansicht (analog zum Raster von `WeekView` in „Warmes Papier & Tannengrün“) mit Mittags- und Abend-Slots, direktem manuellem Bearbeiten sowie kompaktem Einstieg für vier KI-Workflows:
    1. **„Woche mit KI planen“** (berücksichtigt Allergien, Vorlieben, No-Gos und schnelle Gerichte aus `familienkompass.md` sowie volle Kalendertage).
    2. **„Aus Kühlschrank-Foto kochen“** (Foto von Kühlschrank/Vorrat → 2–3 passende Reste-Ideen unter Beachtung von Allergien).
    3. **„Kita-/Schul-Speiseplan einlesen“** (Foto/PDF des Wochen-Speiseplans → legt Mittagsgerichte nach Bestätigung ab und vermeidet abends Wiederholungen).
    4. **„Rezept importieren“** (Foto einer Kochbuchseite oder eingefügte `https://`-Rezept-URL → strukturierte Markdown-Notiz in `memory/wissen/rezepte/`).
- **Rezept-Vault & 1-Klick-Einkaufsliste:**
  - Rezepte liegen als lesbare, durchsuchbare und versionierte Markdown-Dateien in `memory/wissen/rezepte/` (sichtbar im Bereich „Essen“ und über einen Filter im Bereich „Wissen“).
  - Ein Klick auf **„Zutaten auf Einkaufsliste“** (an einem Rezept oder für die ganze geplante Woche) öffnet eine kurze Abhaken-Auswahl (was schon im Haus ist, wird abgewählt) und überträgt die fehlenden Zutaten lokal in die Einkaufsliste.
- **Dezente Dashboard- & Tafel-Modus-Verknüpfung:**
  - Ist für heute ein Gericht geplant, zeigen Dashboard und Tafel-Modus eine einzeilige, ruhige Info (*„Heute auf dem Tisch: …“*); ohne Plan bleibt die Fläche komplett unsichtbar.
- **Sicherheit & Datenschutz:**
  - Rezept-URLs werden ausschließlich lokal im Main-Prozess per HTTPS mit SSRF-Schutz abgerufen; Inhalte aus Rezept-URLs, Rezeptfotos und Kita-Speiseplänen gelten strikt als externe Inhalte (deaktivieren Auto-Approve im Chat-Zug).
  - `site/datenschutz.html` dokumentiert den optionalen Abruf vom Nutzer angegebener Rezept-URLs.

Nicht im Scope:
- Nährwert-Tracking, Kalorienzählen oder Diät-Analysen.
- Automatische Supermarkt-Bestellungen (REWE, Picnic, Instacart).
- Permanente Vorrats-/Kühlschrank-Bestandsdatenbank mit Mindesthaltbarkeitsdaten.

## Capabilities

### New Capabilities
- `meal-planning`: Kontextbezogener 7-Tage-Essensplan, KI-Planung auf Basis von Familienkompass, Kalender, Kühlschrank-Fotos und Kita-/Schul-Speiseplänen, Rezept-Import per Foto oder URL sowie Zutaten-Übernahme in die Einkaufsliste.

### Modified Capabilities
- `app-shell`: Ergänzt den Bereich „Essen“ in der linken Hauptnavigation zwischen „Aufgaben“ und „Wissen“.
- `knowledge-vault`: Unterstützt den Unterordner `memory/wissen/rezepte/` für strukturierte Rezept-Notizen inkl. Volltextsuche, Historie und Filterung in der Wissens-Ansicht.

## Impact

- **Datenbank:** Neue Drizzle-Migration für `meal_entries` (`id`, `date`, `slot`: `'lunch' | 'dinner'`, `title`, `recipeNoteId`, `source`: `'family' | 'kita'`, `notes`, `updatedAt`).
- **Main-Prozess:** Neues Modul `src/main/meals/index.ts`, sicherer Rezept-URL-Abruf `src/main/meals/recipe-fetch.ts` (SSRF-Prüfung analog zu `.ics`-Feeds, JSON-LD `schema.org/Recipe`-Extraktion + Text-Fallback), neuer Skill `resources/prompts/skills/essensplaner.md`, Erweiterung von `src/main/vault/paths.ts` und `src/main/vault/index.ts` für `wissen/rezepte/`, Chat-Tools und Action-Typen in `src/main/chat/`.
- **Shared / IPC:** Kanäle `meals:week`, `meals:set`, `meals:clear`, `meals:importUrl`, `meals:addIngredientsToShopping`.
- **Renderer (Designsystem-konform):** Neue Seite `src/renderer/src/features/meals-page.tsx`, kompakter Hinweis „Heute auf dem Tisch“ auf Dashboard & Tafel-Modus, Filter-Pills („Alle“ | „Notizen“ | „Rezepte“) in `knowledge.tsx`.
- **Datenschutz (`site/datenschutz.html`):** Neuer Abschnitt/Hinweis für den rein vom Nutzer ausgelösten HTTPS-Abruf einer Rezept-URL.
