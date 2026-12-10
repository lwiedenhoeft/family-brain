# Tasks

## 1. Spike mit echtem Konto (Abbruchkriterium)

- [x] 1.1 Mensch + Agent: Mit einem ChatGPT-Plus-Konto aus Deutschland per Wegwerf-Skript (außerhalb von `src/`) anmelden, `/v1/models` abrufen und eine `/v1/responses`-Anfrage mit `store: false`, `stream: true` senden. Prüfen: Antwort kommt an (keine regionale `403`); Modellkatalog und Token-Lebensdauer in design.md unter „Open Questions“ eingetragen und Standardmodelle festgelegt.
- [x] 1.2 Im selben Skript über das AI SDK (`createOpenAI(...).responses`, `streamText`) eine Anfrage mit Systemprompt, zwei Werkzeugen und einem Bild senden. Prüfen: Notiz in design.md, welche Felder das SDK erzeugt, die der Abo-Zugang ablehnt, und ob `providerOptions.openai` reicht oder der `fetch`-Wrapper umformen muss. Scheitern Werkzeuge oder Region, wird der Change pausiert und hier vermerkt.

## 2. Modellaufruf auf Streaming

- [x] 2.1 Chat (`src/main/chat/index.ts`) und Wochenbriefing (`src/main/briefing/index.ts`) von `generateText` auf `streamText` umstellen und auf das Endergebnis warten. Prüfen: `npm test` und `npm run test:e2e` unverändert grün (Testmodell unterstützt Streaming).

## 3. Anmeldung, Ablage, Erneuerung, Abmelden

- [x] 3.1 `loopbackLogin` reicht alle Callback-Parameter an `exchange` weiter und erhält einen einstellbaren Callback-Pfad (`/auth/callback` für OpenAI); Google und Notion bleiben unverändert. Prüfen: bestehende Tests in `src/main/google/oauth.test.ts` und `src/main/notion/auth.test.ts` grün, neuer Test für zusätzliche Parameter.
- [x] 3.2 Simulierter OpenAI-Anmeldeserver für Tests (Autorisierung mit Rückgabe von `client_id`, Token, Erneuerung mit rotierendem Token, Widerruf). Prüfen: Server startet in einem Unit-Test und beantwortet einen vollständigen Ablauf.
- [x] 3.3 `src/main/ai/chatgpt-auth.ts`: Anmeldung mit PKCE, Installationskennung, Prüfung des ID-Tokens gegen OpenAIs JWKS und des Scopes `chatgpt.tokens.use.direct`, Ablage als `chatgpt-session` in `safeStorage`. Prüfen: Unit-Tests für Erfolg, Abbruch, fehlende Abo-Freigabe, Kein-Schlüsselbund, gleiche Installationskennung bei erneuter Anmeldung.
- [x] 3.4 Erneuerung mit gemeinsamem Promise und endgültige vs. vorübergehende Fehler; Abmelden mit Widerruf und lokalem Löschen auch bei Netzwerkfehler. Prüfen: Unit-Tests „zwei Anfragen → eine Erneuerung“, „`invalid_grant` löscht Token“, „Netzwerkfehler behält Token“, „Widerruf nicht erreichbar löscht lokal“.
- [x] 3.5 Test, dass kein Token im Klartext in DB, Log-Datei oder Absturzbericht landet und die Oberfläche nur Status und E-Mail erhält. Prüfen: Unit-Test analog zu `src/main/secrets.test.ts`, Telemetrie-Scrubbing-Test um Token-Muster ergänzt.

## 4. Anbieter `chatgpt`

- [ ] 4.1 `chatgpt` in `PROVIDERS` und `DEFAULT_MODELS` (`gpt-6-luna` / `gpt-6.2-sol`); `createProviderModel` mit Platzhalter-`apiKey`, Token-`fetch` und `providerOptions.openai.store = false`. Prüfen: Unit-Test gegen den simulierten Server – gesendeter Body hat `store: false`, `stream: true`, keine verbotenen Felder, keine `role: system`-Nachricht; Mensch prüft einmal „schnell“ (`gpt-6-luna`) mit einer Werkzeug-Anfrage.
- [x] 4.2 Test, dass E-Mail-Adresse und Kontokennungen nie im gesendeten Body stehen. Prüfen: Unit-Test gegen den simulierten Server mit einer Chat-Anfrage.
- [x] 4.3 Fehlerzuordnung in `src/main/ai/errors.ts` über `error.code`, auch für Fehler-Events im Stream mit HTTP 200 (neue Kategorien `not-eligible`, `signed-out`, Modell nicht im Abo, `{"detail": …}`-Antworten) und deutsche Texte in `llm-error`. Prüfen: Tabellen-Unit-Test je `subscription_sharing_*`-Code.
- [x] 4.4 Prüfaufruf nach der Anmeldung; Anbieter wird nur bei Erfolg aktiv; Anbieterwechsel lässt die Anmeldung bestehen. Prüfen: Unit-Tests „kostenloses Konto aktiviert nicht“, „Zurück zum ChatGPT-Abo ohne neue Anmeldung“.
- [ ] 4.5 IPC-Kanäle `chatgpt:signIn`, `chatgpt:signOut`, `chatgpt:status` in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts`. Prüfen: Bridge-Form im E2E-Test aktualisiert und grün.

## 5. Oberfläche

- [ ] 5.1 Anbieterwahl (`provider-form.tsx`): Eintrag „ChatGPT-Abo“ mit Hinweis, Knopf „Mit ChatGPT anmelden“, Anleitung, Hinweis auf fehlende Spracheingabe; „Weiter“ in der Einrichtung nach erfolgreicher Prüfung. Prüfen: E2E mit simuliertem Server – Einrichtung bis Dashboard ohne Key.
- [ ] 5.2 Einstellungen: „Mit ChatGPT verbunden“ mit E-Mail, „Abmelden“, „Nutzung ansehen“. Prüfen: E2E – Abmelden zeigt „Nicht verbunden“.
- [ ] 5.3 Mikrofon und Hinweis für alle Anbieter ohne Audio; `transcribeAudio` lehnt `chatgpt` ab. Prüfen: Unit-Test in `transcribe.test.ts`, E2E analog zu „microphone is disabled with Anthropic“.
- [ ] 5.4 E2E: Abo-Kontingent aufgebraucht und Anmeldung getrennt zeigen die Meldungen mit Button „Zu den Einstellungen“. Prüfen: E2E mit simuliertem Server, der die Fehler liefert.

## 6. Datenschutz und Doku

- [ ] 6.1 `site/datenschutz.html`, Abschnitt KI-Anbieter: Anmeldung bei OpenAI, was lokal gespeichert wird (verschlüsselte Anmeldung, E-Mail nur zur Anzeige, Installationskennung), Nutzung zählt zum Abo, Hinweis auf Trennen in den ChatGPT-Einstellungen. Prüfen: Abschnitt vorhanden, Seite lokal geöffnet.
- [ ] 6.2 `projektbeschreibung_family_brain.md`: Bring-your-own-Key um „oder ChatGPT-Abo“ ergänzen. Prüfen: Abschnitt angepasst.

## 7. Abnahme

- [ ] 7.1 Mensch: Paketierter Build, Einrichtung mit echtem ChatGPT-Plus-Konto, Chat mit Werkzeug (Aufgabe anlegen), Foto anhängen, Wochenbriefing, Abmelden; Ergebnis in `docs/manuelle-pruefungen.md`. Prüfen: Eintrag vorhanden.
- [ ] 7.2 `npm run typecheck`, `npm test`, `npm run test:e2e`, `openspec validate chatgpt-anmeldung --strict`. Prüfen: alle grün.

## Workflow follow-up

- Erst umsetzen, wenn `alpha-feedback-1` archiviert ist (die `voice-input`-Fassung baut darauf auf).
- Nach Abnahme archivieren.
