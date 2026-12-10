# Proposal

## Why

Einen API-Key anzulegen und einzufügen ist für nicht-technische Familien die größte Hürde der Einrichtung. Viele Familien zahlen schon ein ChatGPT-Abo. Seit OpenAI „Sign in with ChatGPT“ für lokal laufende Open-Source-Apps freigegeben hat, kann Family Brain (AGPL, Desktop-App ohne Server) dieses Abo offiziell nutzen: anmelden im Browser statt Key kopieren, ohne zusätzliche Kosten.

Bei Anthropic und Google ist das nicht erlaubt (Anthropic verbietet Abo-Anmeldungen in fremden Apps; Google bietet für Google-AI-Abos keinen Zugang für Drittanbieter). Diese Anbieter bleiben beim Key.

Meilenstein: **Pilot** (Vereinfachung der Einrichtung vor dem Start mit befreundeten Familien). Liegt außerhalb von M1–M3.

## What Changes

- Neuer Anbieter **„ChatGPT-Abo“** neben Gemini, OpenAI und Anthropic. Statt eines Keys gibt es den Knopf „Mit ChatGPT anmelden“: Anmeldung und Zustimmung im Standard-Browser, Rückkehr in die App.
- Die App speichert die Anmeldung verschlüsselt, erneuert sie selbstständig und kann sich abmelden. Abmelden widerruft die Anmeldung bei OpenAI.
- Chat, Kennenlernen und Wochenbriefing laufen mit dem ChatGPT-Abo genauso wie mit einem Key. Die Nutzung zählt zum Kontingent des Abos.
- Eigene, verständliche Meldungen für „Abo nicht berechtigt“ (z. B. kostenloses ChatGPT-Konto) und „Abo-Kontingent aufgebraucht“, mit Link zur Nutzungsübersicht in den ChatGPT-Einstellungen.
- **Spracheingabe ist mit dem ChatGPT-Abo nicht verfügbar**: OpenAI schließt Transkription für diesen Zugang aus. Mikrofon und Hinweis verhalten sich wie bei Anthropic.
- Einrichtung und Einstellungen zeigen das verbundene ChatGPT-Konto statt „Key gespeichert“.
- `site/datenschutz.html` beschreibt die Anmeldung bei OpenAI und was dabei lokal gespeichert wird.
- Gemini bleibt vorausgewählt und „Empfohlen“; das ChatGPT-Abo ist der empfohlene Weg für Familien, die schon ChatGPT Plus oder Pro haben.

Nicht im Scope:
- Claude- oder Google-AI-Abos statt Keys (von den Anbietern nicht erlaubt).
- Anthropics „Linked Billing“ (braucht einen eigenen Server und ein bezahltes Entwicklerkonto).
- Spracheingabe mit dem ChatGPT-Abo, auch nicht über einen zusätzlichen Key.
- Mehrere ChatGPT-Konten gleichzeitig oder ein Kontowechsel ohne Abmelden.
- Eine kostenpflichtige oder gehostete Variante von Family Brain (dafür müsste OpenAI gesondert zustimmen).

## Capabilities

### New Capabilities
- `chatgpt-sign-in`: Anmeldung mit dem ChatGPT-Konto, Ablage und Erneuerung der Anmeldung, Abmelden mit Widerruf, Datenschutzregeln für die Anmeldedaten.

### Modified Capabilities
- `llm-provider`: vierter Anbieter „ChatGPT-Abo“; Modellstufen und Fehlerkategorien für das Abo-Kontingent.
- `onboarding`: Schritt „KI-Anbieter“ akzeptiert eine erfolgreiche ChatGPT-Anmeldung statt eines Keys; Anleitung für das ChatGPT-Abo.
- `app-settings`: Einstellungsseite zeigt das verbundene ChatGPT-Konto und „Abmelden“.
- `voice-input`: Mikrofon ist auch mit dem ChatGPT-Abo deaktiviert, mit sichtbarem Hinweis.

Abhängigkeit: Die `voice-input`-Änderung baut auf der Fassung aus `alpha-feedback-1` auf (sichtbarer Hinweis bei Anthropic). `alpha-feedback-1` muss vor diesem Change archiviert sein.

## Impact

- `src/main/ai/` (neuer Anbieter, Modellaufruf mit Streaming), neues Modul für die ChatGPT-Anmeldung, `src/main/oauth-loopback.ts` (Callback mit zusätzlichen Parametern).
- Aufrufer von `generateText` in `src/main/chat/index.ts` und `src/main/briefing/index.ts` (der Abo-Zugang verlangt Streaming).
- `src/shared/settings.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` (neue IPC-Kanäle für Anmelden/Abmelden/Kontostatus).
- `src/renderer/src/features/provider-form.tsx`, `onboarding.tsx`, `settings-page.tsx`, `mic-button.tsx`.
- `site/datenschutz.html`.
- Tests: Unit-Tests für Anmeldung, Erneuerung, Fehlerzuordnung; E2E mit einem simulierten OpenAI-Anmeldeserver.
- Kein neuer Server, keine neue Laufzeitabhängigkeit vorgesehen (Entscheidung zum OpenAI-DevKit in design.md).
