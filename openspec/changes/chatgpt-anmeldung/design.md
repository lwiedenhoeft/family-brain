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
Anmeldung, Erneuerung und Widerruf in einem neuen Modul `src/main/ai/chatgpt-auth.ts`, aufgebaut auf `loopbackLogin`. `exchange` bekommt die vollständigen Callback-Parameter, weil OpenAI bei der Erstanmeldung die neue `client_id` mitschickt. Der Callback-Pfad wird einstellbar: OpenAI verlangt genau `http://127.0.0.1:<port>/auth/callback`, Google und Notion bleiben bei `/callback`. Das ID-Token wird gegen OpenAIs JWKS geprüft (Signatur, Aussteller, Zielgruppe = ausgegebene `client_id`, Ablauf, `nonce`).
- Warum: Das Muster (PKCE, Loopback, `state`, `safeStorage`) existiert schon für Google und Notion und ist getestet. Keine neue Abhängigkeit im Main-Prozess.
- Alternative: OpenAIs DevKit (`createChatGPT`, `@siwc/react`). Wird im Spike nur als Referenz gelesen; übernommen wird es nicht, solange Lizenz und Speicherformat (eigene Datei statt `safeStorage`) nicht zur Produkt-Invariante „Geheimnisse nur in safeStorage“ passen.

### 3. Ablage der Anmeldung
Ein Geheimnis `chatgpt-session` (JSON mit `client_id`, Zugangs- und Erneuerungstoken, Ablaufzeit, E-Mail) in `safeStorage`. Installationskennung und ausgegebene `client_id` liegen im zweiten Geheimnis `chatgpt-registration`, das Abmelden überdauert, damit eine erneute Anmeldung dieselbe Kennung und denselben Client nutzt.
- Umsetzung abweichend vom ersten Entwurf (dort: nicht geheime Einstellung): Einstellungen gehen vollständig an die Oberfläche, die laut Spec nur Status und E-Mail sehen darf; die `client_id` ist an das Konto gebunden. Ohne Schlüsselbund ist ohnehin keine Anmeldung möglich, also kostet die verschlüsselte Ablage nichts.

### 4. Modellaufruf: AI SDK mit `store: false` und Token-`fetch`
`createProviderModel('chatgpt', …)` liefert `createOpenAI({ apiKey: 'chatgpt-oauth', baseURL: PROVIDER_BASE_URLS.openai, fetch }).responses(modelId)`; jeder Aufruf setzt `providerOptions.openai.store = false`. Der `fetch`-Wrapper holt vor jeder Anfrage ein gültiges Zugangstoken (Erneuerung über ein gemeinsames Promise, damit parallele Aufrufe nur einmal erneuern) und überschreibt damit den `Authorization`-Header. Den Request-Body formt er nicht um.

Der Platzhalter-`apiKey` ist nötig: Ohne ihn liest das SDK `OPENAI_API_KEY` aus der Umgebung und wirft `LoadAPIKeyError`, wenn die Variable fehlt. Er verhindert außerdem, dass ein zufällig gesetztes `OPENAI_API_KEY` überhaupt gelesen wird.

Spike-Ergebnis (2026-12-10, Plus-Konto aus Deutschland, `gpt-6.2-sol`): Mit `store: false` nimmt der Abo-Zugang die Anfrage des AI SDK unverändert an: Systemprompt als `developer`-Nachricht, zwei Werkzeuge als normale `function`-Einträge, ein Bild, eine Werkzeug-Schleife über mehrere Schritte. Ohne `store: false` kommt `400 {"detail":"Store must be set to false"}`. Das SDK setzt dabei selbst `include: ["reasoning.encrypted_content"]`. Die Doku verlangt gruppierte Werkzeuge und `instructions`; beides war in der Praxis nicht nötig. Ein Test gegen den simulierten Server sichert die gesendete Form ab, damit eine Änderung bei OpenAI auffällt.

Alle Aufrufer wechseln von `generateText` auf `streamText` und warten auf das Endergebnis. Für Key-Anbieter ändert das nur den Transport, nicht das Ergebnis.
- Warum: Der Wechsel auf Streaming an den zwei Aufrufstellen ist klein. Der Rest der Request-Form ist anbieterspezifisch und gehört an eine Stelle, damit Chat, Briefing und Kennenlernen unverändert bleiben.
- Alternative: Eigener Responses-Client ohne AI SDK nur für `chatgpt`. Verworfen, weil die Werkzeug-Schleife des Chats (`stopWhen`, Tool-Aufrufe) dann doppelt existieren würde.

### 5. Prüfaufruf statt Key-Test
Nach der Anmeldung läuft ein minimaler Aufruf („ping“, ohne `maxOutputTokens`, das der Abo-Zugang ablehnt). Erst bei Erfolg wird `chatgpt` aktiv. Fehler laufen durch dieselbe Zuordnung wie im Chat.

### 6. Fehlerzuordnung
`classifyLlmError` erhält neue Kategorien `not-eligible` und `signed-out`. Zuordnung:
- `subscription_sharing_usage_limit_exceeded` → `quota` (mit Abo-Text und Link `https://chatgpt.com/settings/usage`),
- `subscription_sharing_user_not_eligible` → `not-eligible`,
- `subscription_sharing_invalid_user`, endgültige Erneuerungsfehler (`invalid_grant`, `refresh_token_*`) → `signed-out`,
- `subscription_sharing_usage_unavailable`, `…_user_unavailable`, `503` → `unavailable`,
- `subscription_sharing_unsupported_capability` mit `param=model` → eigene Meldung „Modell nicht im Abo“, sonst `unknown`.

Zugeordnet wird über `error.code`, nie über den HTTP-Status: Im Spike kam „Kontingent aufgebraucht“ als Fehler-Event im Stream (HTTP 200), und das AI SDK meldete ihn als `APICallError` mit `statusCode: 400` und `data.error.code`. Nur Antworten mit `{"detail": …}` ohne Code werden über den HTTP-Status zugeordnet. Absturzberichte erhalten wie bisher nur die Kategorie.

Ob ein Konto berechtigt ist, zeigt nur der Prüfaufruf: Das ID-Token enthält keine Angabe zur Abo-Art.

### 7. Spracheingabe
`transcribeAudio` liefert für `chatgpt` sofort `unsupported`; Mikrofon und Hinweis nutzen dieselbe Logik wie bei Anthropic (Liste der Anbieter ohne Audio statt Vergleich mit `'anthropic'`).

### 8. Testbarkeit
Ein simulierter OpenAI-Server (Autorisierung, Token, Widerruf, `/v1/responses` als SSE) für Unit- und E2E-Tests, aktiviert wie das Testmodell nur in nicht paketierten Builds über eine Umgebungsvariable. Der Basis-Endpunkt bleibt in paketierten Builds fest (`PROVIDER_BASE_URLS`, `auth.openai.com`).

## Risks / Trade-offs

- [Abo-Zugang ist eine Vorschau und kann sich ändern] → Anbieter-Code an einer Stelle; Fehler „Unbekannt“ statt Absturz; Gemini/OpenAI-Key bleiben jederzeit möglich.
- [Regionale Sperre für Deutschland/EU] → Im Spike ging alles aus Deutschland durch. Eine spätere Sperre landet als `403` in „Abo nicht berechtigt“ bzw. „Unbekannt“; Key-Anbieter bleiben möglich.
- [OpenAI erzwingt später das dokumentierte Werkzeug-Format] → Test der gesendeten Form gegen den simulierten Server; der `fetch`-Wrapper ist die Stelle für eine Umformung.
- [Kontingent ist mit Codex und anderen Agenten desselben Abos geteilt] → Im Spike war es durch andere Nutzung zunächst aufgebraucht. Die Meldung „Kontingent aufgebraucht“ nennt das ausdrücklich.
- [Plus-Kontingent von fünf Stunden wird mit anderen Apps geteilt] → klare Meldung mit Link zur Nutzungsübersicht; kein automatisches Ausweichen auf einen Key.
- [Abhängigkeit von `alpha-feedback-1`] → erst nach dessen Archivierung umsetzen; die `voice-input`-Fassung hier baut darauf auf.
- [Familie verwechselt „OpenAI“ und „ChatGPT-Abo“] → getrennte, klar beschriftete Einträge mit Hinweis „Key nötig“ bzw. „Plus oder Pro nötig, kein Key“.

## Migration Plan

Keine Datenmigration: neue Einstellungen erhalten Standardwerte, `provider` bleibt für bestehende Installationen unverändert. Rücknahme: Eintrag `chatgpt` aus `PROVIDERS` entfernen; eine gespeicherte Anmeldung wird dann ignoriert und kann über „Geheimnis löschen“ entfernt werden.

## Open Questions

- Standardmodelle: Katalog eines Plus-Kontos am 2026-12-10: `gpt-6.2-sol`, `gpt-6.2-astra`, `gpt-6.1-terra`, `gpt-6.1-sol`, `gpt-6-astra`, `gpt-6-sol`, `gpt-6-luna`, `gpt-5.6-luna`. Gewählt: „gründlich“ = `gpt-6.2-sol` (im Spike mit Werkzeugen und Bild geprüft), „schnell“ = `gpt-6-luna` (vom Server selbst als schnelleres Modell genannt, Header `x-codex-safety-buffering-faster-model`; noch nicht mit Werkzeugen geprüft, das holt Aufgabe 4.1 nach). Beide lassen sich in den Einstellungen ändern.
- Token-Lebensdauer: Zugangstoken im Spike `expires_in = 3600` (1 Stunde); die Erneuerung startet deshalb kurz vor Ablauf (Aufgabe 3.4). Die Lebensdauer des Erneuerungstokens nennt die Token-Antwort nicht und war im Spike nicht beobachtbar; ein endgültig abgelehntes Erneuerungstoken führt zur erneuten Anmeldung (siehe Spec „Selbstständige Erneuerung“).
- Bleibt der Link „Nutzung ansehen“ auf `https://chatgpt.com/settings/usage` stabil? Wird vor der Veröffentlichung erneut geprüft.
