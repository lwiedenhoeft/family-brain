# Design

## Context

Baut auf `app-geruest` auf: typisierter IPC-Vertrag, `handle()` mit Absenderprüfung, Geheimnis-Speicher (`secrets`), Drizzle-Migrationen. Motivation: siehe `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Eine Modellschicht (`getModel(tier)`), die Chat, Briefing und Ramp-up später nur noch aufrufen.
- Eine Fehlerklassifizierung, die alle KI-Funktionen teilen, damit jede Meldung gleich aussieht.

**Non-Goals:**
- Streaming, Tool-Calling (Chat-Change).
- Modellliste vom Anbieter abrufen: Freitextfelder reichen; falsche Namen fallen beim nächsten Aufruf als „Unbekannter Fehler“ auf.

## Decisions

### Einstellungen: Key-Value-Tabelle
`settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)` mit JSON-Werten, gelesen über ein typisiertes Modul mit Standardwerten. Alternative: eine Spalte je Einstellung – jede neue Einstellung bräuchte eine Migration.

### Keys je Anbieter
Geheimnis-Namen `llm-key:gemini`, `llm-key:openai`, `llm-key:anthropic`. Erfüllt „Keys bleiben beim Anbieterwechsel“ ohne Zusatzlogik.

### Key-Test
`generateText` mit dem „schnell“-Modell, Prompt „ping“, `maxOutputTokens: 1`, `maxRetries: 0`. Erst bei Erfolg `secrets.set`. Kosten: ein Token.

### Standardmodelle
| Anbieter | schnell | gründlich |
|---|---|---|
| Gemini | `gemini-flash-latest` | `gemini-pro-latest` |
| OpenAI | `gpt-5.4-mini` | `gpt-5.5` |
| Anthropic | `claude-haiku-5-5` | `claude-sonnet-5-5` |

Gemini nutzt `-latest`-Aliase, damit der Standard nicht veraltet. Die übrigen Namen stehen an einer Stelle im Code und werden bei Bedarf per Update angepasst.

### Fehlerklassifizierung
Reine Funktion `classifyLlmError(error)` auf Basis von `APICallError.statusCode` aus dem AI SDK: 401/403 → `invalid-key`, 429 → `quota`, 5xx/Netzwerk (kein Statuscode, `fetch failed`, `ECONNREFUSED`, `ENOTFOUND`, Timeout) → `unavailable`, sonst `unknown`. Gemini meldet ungültige Keys teils mit 400 und `API_KEY_INVALID` im Text – Sonderfall. Alle Aufrufe setzen `maxRetries: 0` (Spec: keine selbstständigen Wiederholungen). Über IPC geht nur die Kategorie, nie die rohe Fehlermeldung.

### Einrichtungs-Assistent
Renderer-Zustand: `onboardingDone` aus den Einstellungen entscheidet zwischen Assistent und Hauptlayout. Der Schrittindex liegt im React-State; beim Neustart beginnt der Assistent wieder bei „Willkommen“ (bereits gespeicherte Keys bleiben, der Schritt zeigt „Key gespeichert“).

### Fehlerberichte
`@sentry/electron` wird im Main-Prozess nur initialisiert, wenn (a) die Einstellung `crashReports` an ist und (b) beim Build `SENTRY_DSN` gesetzt war (`import.meta.env.MAIN_VITE_SENTRY_DSN`). Änderungen wirken ab dem nächsten Start – Sentry lässt sich nicht sauber zur Laufzeit abschalten; die Oberfläche sagt das. Nur Main-Prozess: Renderer-Fehler gelangen nicht automatisch in Berichte, das hält die CSP (`connect-src 'self'`) intakt.
`beforeSend` als reine Funktion `scrubEvent`: entfernt `message`, `exception.values[].value`, `breadcrumbs`, `request`, `user`, `extra`, `contexts` außer `os`/`app`; kürzt `stacktrace.frames[].filename`/`abs_path` auf den Teil ab `app.asar`/`out/` bzw. auf den Dateinamen; ergänzt Tag `llm_provider`. `sendDefaultPii: false`, keine Performance-Daten.

### Sync-Ordner-Prüfung
Reine Funktion `findSyncFolder(path)`: prüft Pfadsegmente gegen bekannte Namen (`Dropbox`, `OneDrive*`, `Google Drive`, `My Drive`, `iCloudDrive`, `iCloud Drive`, `SynologyDrive`, `Nextcloud`, `ownCloud`), case-insensitiv. Ergebnis über IPC (`app:dataFolderWarning`).

### Externe Links
Anleitungs-Links sind normale `<a target="_blank" href="https://…">`; der Window-Open-Handler aus `app-geruest` öffnet sie im Browser.

## Risks / Trade-offs

- [Anbieter ändern Modellnamen] → Gemini über Aliase; sonst Fehlerkategorie `unknown` mit Hinweis „Modellname prüfen“ in den Einstellungen.
- [Sync-Erkennung über Namen ist heuristisch] → Fehlalarm ist harmlos (nur Warnung); bekannte Standardpfade decken den Normalfall.
- [Sentry-Scrubbing übersieht ein Feld] → Allowlist-Ansatz (alles entfernen außer bekannten technischen Feldern) statt Blocklist; Unit-Test mit einem Ereignis voller Inhalte.
