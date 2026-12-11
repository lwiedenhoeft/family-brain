# Tasks

## 1. Rezept-Unterordner im Wissens-Vault

- [ ] 1.1 `src/main/vault/paths.ts` und `src/main/vault/index.ts` gezielt um den Unterordner `wissen/rezepte/` erweitern (inkl. FTS5-Indexierung, `.history/`-Snapshot und strenger Pfadprüfung); Unit-Tests für `wissen/rezepte/` und Path-Traversal ergänzen.
- [ ] 1.2 Kompakter Filter („Alle“ | „Notizen“ | „Rezepte“) in `src/renderer/src/features/knowledge.tsx`.

## 2. Essensplan-Speicher & Rezept-URL-Import (Main & DB)

- [ ] 2.1 Drizzle-Schema (`meal_entries`) und Migration erstellen; `src/main/meals/index.ts` (Wochenabfrage, Setzen/Löschen, deterministischer Zutaten-Parser für `## Zutaten` aus Rezept-Notizen) + Unit-Tests.
- [ ] 2.2 `src/main/meals/recipe-fetch.ts`: sicherer HTTPS-Abruf mit SSRF-Schutz (wiederverwendbare Netz-Prüfung wie bei `.ics`), JSON-LD `schema.org/Recipe`-Extraktion + HTML-Text-Fallback, klare Fehlermeldung bei 403/Blockade; Unit-Tests für JSON-LD, Fallback, SSRF und Größenlimit.
- [ ] 2.3 IPC-Kanäle `meals:week`, `meals:set`, `meals:clear`, `meals:importUrl`, `meals:addIngredientsToShopping` in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` und E2E-Bridge-Test ergänzen.

## 3. Essensplaner-Skill & Chat-Integration

- [ ] 3.1 Skill `resources/prompts/skills/essensplaner.md` anlegen und per `ChatMode` (`skill: 'essensplaner'`) in `src/main/chat/index.ts` laden (inkl. Familienkompass-Kontext); neue Chat-Tools `essensplan_lesen`, `essensplan_vorschlagen`, `rezept_anlegen` und Action-Typ `meal.set` in `src/main/chat/actions.ts`.
- [ ] 3.2 Unit-Tests für Allergie-/Kompass-Einbindung, Kita-Speiseplan-Kennzeichnung als externer Inhalt und Prompt-Injection-Schutz bei importierten Rezept-URLs.

## 4. UI-Seite „Essen“ & Dashboard-/Tafel-Anbindung

- [ ] 4.1 Navigationspunkt „Essen“ in `src/renderer/src/App.tsx` ergänzen; `src/renderer/src/features/meals-page.tsx` bauen (7-Tage-Raster analog `WeekView`, Aktionsleiste für KI-Wochenplanung / Kühlschrank-Foto / Kita-Speiseplan / Rezept-Import, manuelles Slot-Bearbeiten, Zutaten-Abhaken-Dialog in die Einkaufsliste, Rezept-Übersicht).
- [ ] 4.2 Dezenter Hinweis „Heute auf dem Tisch“ auf Dashboard (`dashboard.tsx`) und im Tafel-Modus (`AmbientBoard`), nur sichtbar bei vorhandenem Eintrag für heute.

## 5. Datenschutz & Abschlussprüfung

- [ ] 5.1 `site/datenschutz.html` um den optionalen, nutzerinitiierten HTTPS-Abruf von Rezept-URLs ergänzen.
- [ ] 5.2 E2E-Tests (`e2e/meals.spec.ts`) für manuelles Planen, Rezept-Import (mit lokalem Mock-Endpunkt), Zutaten-Übernahme in Einkaufsliste und Dashboard-Hinweis; `npm run typecheck`, `npm test`, `npm run test:e2e`.
