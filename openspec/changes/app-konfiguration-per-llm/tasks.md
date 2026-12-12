# Tasks

## 1. Sichere Einstellungs-Allowlist & neue Action-Typen

- [ ] 1.1 `webSearchEnabled: boolean` (Standard `false`) in `src/shared/settings.ts` und `parseSettingsPatch` (`src/main/settings-patch.ts`) ergänzen; daneben engere `parseLlmSettingsPatch` (nur `theme`, `briefing`, `profiles`, `calendars`, `autostart`) erstellen und per Unit-Test beweisen, dass `provider`, `models`, `autoApproveLocal`, `crashReports`, `backupFolder`, `webSearchEnabled` und `notionDataSource` immer abgewiesen werden.
- [ ] 1.2 Neue `ActionProposal`-Varianten `settings.update`, `feed.add`, `feed.update`, `feed.remove` in `src/shared/chat.ts` definieren und in `src/main/chat/actions.ts` ausführen (inkl. harter Invariante: nie `auto`, `feed.add` immer `external: true`). Die Nebenwirkungen von `settings:update` (`trySetAutostart`, `nativeTheme.themeSource`, `mobile.repair()`) in eine gemeinsame `applySettingsPatch` in `src/main/index.ts` herauslösen, die IPC-Kanal und bestätigte Karte beide nutzen. Unit-Tests in `src/main/chat/actions.test.ts`.

## 2. Isolierte Web-Suche (`web_suchen`)

- [ ] 2.1 `src/main/ai/web-search.ts`: anbieterspezifischer, isolierter Such-Sub-Aufruf (nur Suchbegriff, kein Chat-Verlauf/Vault/Kompass) für Anthropic, OpenAI und Gemini; sauberer Fehler-/Nicht-unterstützt-Fallback für ChatGPT-Abo oder ablehnende Modelle. Ruft `generateText` direkt auf (`completeText` liefert keine `sources`); `trustedUrls` nur aus strukturierten `sources` (`https://`), nie aus dem Antworttext. Unit-Tests mit gemockten Modellen.
- [ ] 2.2 Spike (Mensch/Dev): Einmal gegen echtes ChatGPT-Plus-Abo prüfen, ob `openai.tools.webSearch()` auf der `/v1/responses`-Plan-Route zulässig ist, und Ergebnis in `design.md` festhalten.

## 3. Chat-Werkzeuge & Prompt-Führung

- [ ] 3.1 Neue Chat-Werkzeuge in `src/main/chat/index.ts`: `einstellungen_lesen` (ohne Geheimnisse/E-Mails/`backupFolder`/`autoApproveLocal`; Google-Kalender nur als Name + Kürzel `k1…`, die `einstellung_vorschlagen` im Main-Prozess auf echte IDs abbildet), `einstellung_vorschlagen`, `kalender_abo_vorschlagen` (mit `trustedUrls`-Exfiltrationsschutz und optionaler SSRF-geprüfter `.ics`-Vorschau), `kalender_abo_aendern`, `kalender_abo_entfernen` und `web_suchen` (prüft `webSearchEnabled`, lehnt nach externem Inhalt im Zug ab, begrenzt den Suchbegriff auf 120 Zeichen/eine Zeile, erzwingt max. 3 Suchen/Zug und setzt `externalRead = true`).
- [ ] 3.2 `resources/prompts/chief-of-staff.md` knapp um Konfigurations- und Müllkalender-/Portal-Regeln erweitern (nie private Daten/Kindernamen in Suchanfragen, keine erfundenen `.ics`-URLs bei interaktiven Gemeindeportalen).
- [ ] 3.3 Unit-Tests in `src/main/chat/index.test.ts`: Konfigurations-Vorschlag trotz `autoApproveLocal`, Sperre gegen Sicherheits-Einstellungen, Exfiltrationsschutz (LLM-erfundene URL wird nicht vorab abgerufen), `web_suchen`-Limit (max. 3), `externalRead = true` nach Suche, Sperre nach Upload/Mail im selben Zug, zu langer Suchbegriff, URL nur im Antworttext (nicht in `sources`) wird nicht vorab abgerufen, keine Kalender-ID/E-Mail im Werkzeug-Ergebnis, und Web-Suche aus.

## 4. Renderer-UI, Live-Übernahme & Datenschutz

- [ ] 4.1 `src/renderer/src/features/action-card.tsx`: Vorher→Nachher-Darstellung für `settings.update` sowie Name/Host/URL/Vorschau + `warning`-Badge für `feed.add` (und kompakte Anzeige für `feed.update`/`feed.remove`).
- [ ] 4.2 Live-Übernahme in `src/renderer/src/App.tsx` / `chat.tsx`: Bestätigung einer `settings.update`-Action-Card aktualisiert `settings` sofort im Renderer (Theme, Namen, Briefing ohne Neustart).
- [ ] 4.3 Opt-in-Schalter „Web-Suche im Chat erlauben“ mit Kosten- und Datenschutzhinweis in der Karte „KI“ (`src/renderer/src/features/settings-page.tsx`).
- [ ] 4.4 `site/datenschutz.html` um die optionale Web-Suche, das Restrisiko „Suchbegriff formuliert die KI“ und die Vorab-Prüfung unveränderter Suchtreffer-URLs erweitern.

## 5. E2E-Tests & Abschlussprüfung

- [ ] 5.1 E2E-Test (`e2e/`): Erscheinungsbild/Briefing per Chat umstellen (inkl. Live-Theme-Wechsel nach Bestätigung), Müllkalender per gemockter Web-Suche + lokalem Fake-Feed vorschlagen (Vorschau auf Action-Card, nach Bestätigung sichtbar in `WeekView`), und Web-Suche im Standardzustand aus; `npm run typecheck`, `npm test`, `npm run test:e2e`.
