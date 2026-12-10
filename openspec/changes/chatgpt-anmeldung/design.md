# Design

## Context

Motivation: siehe proposal.md – Why.

Ist-Zustand:
- `src/main/ai/index.ts` baut über das Vercel AI SDK je Anbieter ein Modell aus einem gespeicherten Key (`llm-key:<provider>` in `safeStorage`). Alle KI-Funktionen holen sich ein Modell über `getModel(tier)`.
- Chat (`src/main/chat/index.ts`) und Wochenbriefing (`src/main/briefing/index.ts`) rufen `generateText` auf, der Chat mit Werkzeugen und mehreren Schritten.
- `src/main/oauth-loopback.ts` liefert Desktop-OAuth mit Loopback-Port und `state`; Google und Notion nutzen es. `exchange` erhält nur `code` und `redirectUri`.
- Spracheingabe (`src/main/ai/transcribe.ts`) nutzt für OpenAI die Transkriptions-API mit dem Key.

Vorgaben von OpenAI für die Abo-Nutzung in Open-Source-Apps (developers.openai.com/siwc, Stand 2026-12-10):
- OAuth mit PKCE im System-Browser, Rückkehr über `127.0.0.1`. Erstanmeldung mit `client_id=dynamic_agent_client`; OpenAI registriert dabei einen Client je Nutzer und gibt dessen `client_id` mit der Rückkehr zurück. Kein Client-Secret.
- Scopes: `openid profile email offline_access` plus `resource.invoke` und `chatgpt.tokens.use.direct`, Ressource `https://api.openai.com/v1`. Abo-Nutzung nur, wenn `chatgpt.tokens.use.direct` tatsächlich gewährt ist.
- Pflicht: eine stabile Installationskennung `ext_agent_host_id` (`urn:uuid:…`), vor der ersten Anmeldung erzeugt und dauerhaft gespeichert.
- Inferenz nur über `POST /v1/responses` mit `store: false` und `stream: true`. Nicht erlaubt: `max_output_tokens`, `temperature`, `previous_response_id`, Systemnachrichten als `role: system` (stattdessen `instructions` oder Developer-Nachrichten). Werkzeuge müssen in Namespaces gruppiert oder als `additional_tools` geliefert werden. Bilder und Dateien sind erlaubt, Audio und Transkription nicht.
- Erneuerung per `refresh_token` mit der ausgegebenen `client_id`; Erneuerungstoken rotieren, Erneuerungen müssen serialisiert sein. Abmelden widerruft über den `revocation_endpoint`.
- Eigene Fehlercodes (`subscription_sharing_*`), außerdem Antworten ohne Standard-Fehlerobjekt (`{"detail": …}`) vor Beginn des Streams. `403` kann auch eine regionale Sperre bedeuten.
- Bei ChatGPT Plus gilt ein Fünf-Stunden-Kontingent, das sich alle Apps teilen.

## Goals / Non-Goals

**Goals:**
- Das ChatGPT-Abo ist für alle KI-Funktionen außer Spracheingabe ein vollwertiger Anbieter.
- Keine Änderung am Verhalten für Familien mit Key.
- Anmeldung und Token-Verwaltung sind ohne echtes OpenAI-Konto testbar (Unit und E2E).

**Non-Goals:**
- Streaming-Ausgabe in der Oberfläche. Intern wird gestreamt, angezeigt wird weiter die fertige Antwort.
- Eine Modellauswahl aus dem Kontokatalog in der Oberfläche; es bleiben die zwei Textfelder.

## Decisions

### 1. Eigener Anbieter `chatgpt` statt Anmeldeart von `openai`
`PROVIDERS` erhält `'chatgpt'` mit eigenen Standardmodellen, eigenem Geheimnisnamen und eigener Fehlerzuordnung.
- Warum: anderes Kontingent, andere Fehler, keine Spracheingabe, eingeschränkte Request-Felder. Als Variante von `openai` müsste jede Stelle zwei Fälle unterscheiden, und ein vorhandener OpenAI-Key würde mit der Anmeldung verwechselt.
- Alternative: „OpenAI“ mit Umschalter „Key / ChatGPT-Anmeldung“. Verworfen, weil Spracheingabe dann je nach Umschalter ginge oder nicht, was in der Oberfläche schwer zu erklären ist.

### 2. Eigene schlanke OAuth-Implementierung auf `oauth-loopback.ts`
Anmeldung, Erneuerung und Widerruf in einem neuen Modul `src/main/ai/chatgpt-auth.ts`, aufgebaut auf `loopbackLogin`. `exchange` bekommt die vollständigen Callback-Parameter, weil OpenAI bei der Erstanmeldung die neue `client_id` mitschickt.
- Warum: Das Muster (PKCE, Loopback, `state`, `safeStorage`) existiert schon für Google und Notion und ist getestet. Keine neue Abhängigkeit im Main-Prozess.
- Alternative: OpenAIs DevKit (`createChatGPT`, `@siwc/react`). Wird im Spike nur als Referenz gelesen; übernommen wird es nicht, solange Lizenz und Speicherformat (eigene Datei statt `safeStorage`) nicht zur Produkt-Invariante „Geheimnisse nur in safeStorage“ passen.

### 3. Ablage der Anmeldung
Ein Geheimnis `chatgpt-session` (JSON mit `client_id`, Zugangs-, Erneuerungs- und ID-Token, Ablaufzeit, E-Mail) in `safeStorage`. Die Installationskennung liegt als nicht geheime Einstellung in der Datenbank, weil sie kein Credential ist und Abmelden überdauern muss. Die ausgegebene `client_id` bleibt nach dem Abmelden in den Einstellungen, damit eine erneute Anmeldung denselben Client nutzt.

### 4. Modellaufruf: AI SDK mit angepasstem `fetch`
`createProviderModel('chatgpt', …)` liefert `createOpenAI({ apiKey: <Zugangstoken>, baseURL: PROVIDER_BASE_URLS.openai, fetch }).responses(modelId)`. Der `fetch`-Wrapper
- holt vor jeder Anfrage ein gültiges Zugangstoken (Erneuerung über ein gemeinsames Promise, damit parallele Aufrufe nur einmal erneuern),
- setzt `store: false`, entfernt die verbotenen Felder und wandelt Systemnachrichten in `instructions`,
- gruppiert Werkzeuge so, wie der Abo-Zugang es verlangt.

Alle Aufrufer wechseln von `generateText` auf `streamText` und warten auf das Endergebnis. Für Key-Anbieter ändert das nur den Transport, nicht das Ergebnis.
- Warum: Der Wechsel auf Streaming an den zwei Aufrufstellen ist klein. Der Rest der Request-Form ist anbieterspezifisch und gehört an eine Stelle, damit Chat, Briefing und Kennenlernen unverändert bleiben.
- Alternative: Eigener Responses-Client ohne AI SDK nur für `chatgpt`. Verworfen, weil die Werkzeug-Schleife des Chats (`stopWhen`, Tool-Aufrufe) dann doppelt existieren würde.
- Ob das AI SDK die nötige Form ohne `fetch`-Umbau schon über `providerOptions.openai` (`store`, `systemMessageMode`) erzeugt, klärt der Spike (Aufgabe 1). Der Wrapper bleibt dann so klein wie möglich.

### 5. Prüfaufruf statt Key-Test
Nach der Anmeldung läuft ein minimaler Aufruf („ping“, ohne `maxOutputTokens`, das der Abo-Zugang ablehnt). Erst bei Erfolg wird `chatgpt` aktiv. Fehler laufen durch dieselbe Zuordnung wie im Chat.

### 6. Fehlerzuordnung
`classifyLlmError` erhält neue Kategorien `not-eligible` und `signed-out`. Zuordnung:
- `subscription_sharing_usage_limit_exceeded` → `quota` (mit Abo-Text und Link `https://chatgpt.com/settings/usage`),
- `subscription_sharing_user_not_eligible` → `not-eligible`,
- `subscription_sharing_invalid_user`, endgültige Erneuerungsfehler (`invalid_grant`, `refresh_token_*`) → `signed-out`,
- `subscription_sharing_usage_unavailable`, `…_user_unavailable`, `503` → `unavailable`,
- `subscription_sharing_unsupported_capability` mit `param=model` → eigene Meldung „Modell nicht im Abo“, sonst `unknown`.

Antworten mit `{"detail": …}` werden über den HTTP-Status zugeordnet. Absturzberichte erhalten wie bisher nur die Kategorie.

### 7. Spracheingabe
`transcribeAudio` liefert für `chatgpt` sofort `unsupported`; Mikrofon und Hinweis nutzen dieselbe Logik wie bei Anthropic (Liste der Anbieter ohne Audio statt Vergleich mit `'anthropic'`).

### 8. Testbarkeit
Ein simulierter OpenAI-Server (Autorisierung, Token, Widerruf, `/v1/responses` als SSE) für Unit- und E2E-Tests, aktiviert wie das Testmodell nur in nicht paketierten Builds über eine Umgebungsvariable. Der Basis-Endpunkt bleibt in paketierten Builds fest (`PROVIDER_BASE_URLS`, `auth.openai.com`).

## Risks / Trade-offs

- [Abo-Zugang ist eine Vorschau und kann sich ändern] → Anbieter-Code an einer Stelle; Fehler „Unbekannt“ statt Absturz; Gemini/OpenAI-Key bleiben jederzeit möglich.
- [Regionale Sperre (`403`) für Deutschland/EU nicht ausgeschlossen] → Spike prüft das mit einem echten Konto aus Deutschland. Fällt er negativ aus, wird der Change pausiert.
- [Werkzeug-Format weicht vom AI SDK ab] → Spike klärt es; notfalls formt der `fetch`-Wrapper die Werkzeuge um. Scheitert auch das, pausiert der Change.
- [Plus-Kontingent von fünf Stunden wird mit anderen Apps geteilt] → klare Meldung mit Link zur Nutzungsübersicht; kein automatisches Ausweichen auf einen Key.
- [Abhängigkeit von `alpha-feedback-1`] → erst nach dessen Archivierung umsetzen; die `voice-input`-Fassung hier baut darauf auf.
- [Familie verwechselt „OpenAI“ und „ChatGPT-Abo“] → getrennte, klar beschriftete Einträge mit Hinweis „Key nötig“ bzw. „Plus oder Pro nötig, kein Key“.

## Migration Plan

Keine Datenmigration: neue Einstellungen erhalten Standardwerte, `provider` bleibt für bestehende Installationen unverändert. Rücknahme: Eintrag `chatgpt` aus `PROVIDERS` entfernen; eine gespeicherte Anmeldung wird dann ignoriert und kann über „Geheimnis löschen“ entfernt werden.

## Open Questions

- Welche Standardmodelle für „schnell“ und „gründlich“? Entscheidet der Spike anhand des Modellkatalogs eines Plus-Kontos.
- Bleibt der Link „Nutzung ansehen“ auf `https://chatgpt.com/settings/usage` stabil? Wird vor der Veröffentlichung erneut geprüft.
