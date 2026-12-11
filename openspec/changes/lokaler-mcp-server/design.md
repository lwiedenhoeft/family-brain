# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Zielgruppe. `@modelcontextprotocol/sdk` (`^1.32.2`) ist bereits direkte Abhängigkeit in `package.json` (genutzt für den Notion-Client in `src/main/notion/mcp-table.ts`). Geheimnisse liegen ausschließlich in `safeStorage` (`src/main/secrets.ts`); der Renderer erhält niemals Klartext-Geheimnisse (harte Produkt-Invariante in `AGENTS.md` und `secret-storage`-Spec).

## Goals / Non-Goals

**Goals:**
- Sicherer, rein lokaler MCP-Server ohne neue externe Abhängigkeiten und ohne Risiko für Familien, die ihn nicht einschalten.
- Token bleibt strikt im Main-Prozess (auch beim Kopieren der Client-Konfiguration).
- Wiederverwendung der bestehenden Domänen-Stores (`vault`, `tasks`, `calendars`, optional `checklists`/`meals`), damit `.history/`, Pfad-Sicherheit und `external`-Kennzeichnung automatisch greifen.

**Non-Goals:**
- Keine Fernfreigabe über LAN/Internet, kein TLS-Zertifikatsmanagement, kein OAuth-Server.
- Kein Schreibzugriff auf Google Kalender oder App-Einstellungen über MCP.
- Kein eigener Eintrag in der Hauptnavigation oder in der Einstellungs-Sprungleiste.

## Decisions

### 1. Transport: Loopback Streamable HTTP (`127.0.0.1`) statt eigener stdio-Binary
Der MCP-Server läuft direkt im laufenden Electron-Main-Prozess über `node:http` (`server.listen(0, '127.0.0.1')` oder fester bevorzugter Loopback-Port mit Fallback auf freien Port, wenn belegt) mit `StreamableHTTPServerTransport` aus `@modelcontextprotocol/sdk`.
- *Begründung:* Eine separate stdio-Binary müsste parallel zur laufenden Electron-App auf dieselbe SQLite-Datenbank zugreifen – das widerspricht der Einzelinstanz-Invariante (`app-shell`) und birgt SQLite-Locking-/Backup-Konflikte. Im Main-Prozess teilt der MCP-Server denselben SQLite-Handle, denselben `vault`-FTS-Index und dasselbe `safeStorage`.
- *Alternative erwogen:* Kleines Node-Shim-Skript für stdio-only-Clients, das an `127.0.0.1:<port>` weiterleitet. Nicht in v1 nötig, da Claude Desktop, Cursor und Codex Streamable HTTP direkt unterstützen (und ein späterer Einzeiler-Bridge-Wrapper jederzeit ohne Server-Änderung ergänzt werden kann).

### 2. Sicherheit gegen lokale Angriffe & DNS-Rebinding
- **Port-Bindung:** Fest auf `'127.0.0.1'` (nie `'0.0.0.0'` oder `'::'`).
- **Host-Prüfung:** Nur `127.0.0.1:<port>` oder `localhost:<port>` zulässig; abweichende `Host`-Header erhalten `403`.
- **Origin-Prüfung:** Jede Anfrage mit gesetztem `Origin`-Header erhält `403` (Desktop-MCP-Clients senden keinen Browser-`Origin`; schützt zuverlässig gegen Websites im Browser des Nutzers).
- **Bearer-Token:** 32 Byte `crypto.randomBytes(32).toString('base64url')`, erzeugt bei erster Aktivierung, gespeichert in `safeStorage` unter `mcp-server-token`, Vergleich per `crypto.timingSafeEqual`. Ohne verfügbaren OS-Schlüsselbund (`!isEncryptionReal`) wird die Aktivierung mit derselben verständlichen Meldung wie bei `llm-provider` abgelehnt.
- **Kein Token im Renderer:** Der IPC-Kanal `mcpServer:copyConfig` baut das JSON-Snippet im Main-Prozess und ruft `clipboard.writeText(...)` auf (analog zu `support:copyLog` in `src/main/index.ts:474`). `mcpServer:status` liefert ausschließlich `{ enabled, allowWrites, running, port, encryptionAvailable }`.

### 3. Domänen-Schutz bei Schreibzugriffen
- **Vault:** `notiz_anlegen` und `notiz_aendern` rufen `vault.create(..., 'llm')` / `vault.write(..., 'llm')` auf – damit greifen `safeNotePath` (nur `memory/*.md`), Symlink-Prüfung, FTS5-Index und `.history/`-Snapshot (letzte 20 Versionen) ohne Sonderpfad.
- **Aufgaben:** `aufgabe_anlegen` über MCP setzt `external: true` in SQLite (identisch zu Notion-Aufgaben), sodass Family Brains Chat solche Titel als externe Inhalte behandelt und Auto-Approve sperrt.
- **Kein Kalender-Schreiben:** Werkzeuge zum Schreiben in Google Kalender werden gar nicht erst registriert.

### 4. Ruhige UI-Einbettung (`settings-page.tsx`)
Am Ende der Einstellungsseite (unterhalb von „Datenschutz“ oder am unteren Ende von „Kalender & Mobil“) erscheint ein standardmäßig **eingeklapptes** `<details>`- bzw. Radix-Collapsible-Panel **„Für Fortgeschrittene: Lokaler MCP-Zugang“** mit dezentem `outline`-Badge „Optional“:
- Geschlossen: Eine ruhige Zeile, stört nicht-technische Familien überhaupt nicht.
- Geöffnet:
  - 2 Zeilen Erklärung inkl. Datenschutz-Hinweis (*„Nur lokal auf diesem Rechner erreichbar. Verbundene KI-Apps senden abgerufene Inhalte an deren jeweiligen Anbieter.“*).
  - Switch **„Lokalen MCP-Zugang einschalten“** (standardmäßig aus) + Status-Badge (`Aktiv · 127.0.0.1:<port>` / `Aus`).
  - Zweiter Switch (nur sichtbar wenn aktiv): **„Lokale Schreibzugriffe erlauben (Notizen & Aufgaben)“** (standardmäßig aus; Hinweis, dass Kalender nie beschrieben wird und Notizen immer versioniert werden).
  - Zwei Buttons (nur aktiv wenn Server läuft): **„Konfiguration kopieren“** (mit kurzem Feedback „Kopiert“) und **„Zugangsschlüssel erneuern“** (mit `ConfirmDialog`).

## Risks / Trade-offs

- **[Dynamischer Port ändert sich nach App-Neustart und bricht Client-Konfiguration]** → Statt jedes Mal Port `0` zu wechseln, wählt die App einmalig beim ersten Aktivieren einen zufälligen hohen Port (z. B. `49152–60999`), speichert ihn in `settings.mcpServer.port` und nutzt ihn wieder; nur bei Port-Konflikt weicht sie auf einen freien Port aus und zeigt den geänderten Port in den Einstellungen.
- **[Nutzer kopiert Token in eine ungesicherte Datei oder teilt es versehentlich]** → „Zugangsschlüssel erneuern“ widerruft das alte Token mit einem Klick; Support-Log (`main.log`) und Sentry-`beforeSend` maskieren das Token-Muster bzw. loggen nie Authorization-Header.
- **[Schreibzugriffe durch fehlerhafte Dritt-KI-Clients]** → Standardmäßig Nur-Lesen; Schreibzugriff muss getrennt eingeschaltet werden, jede Notiz-Änderung erzeugt eine `.history/`-Version mit 1-Klick-Wiederherstellung.

## Migration Plan

Keine Datenbank-Migration nötig: `mcpServer` ist ein neues Feld in `DEFAULT_SETTINGS` (`src/shared/settings.ts`, JSON-Key-Value in SQLite). Bestehende Installationen starten mit `{ enabled: false, allowWrites: false, port: null }`.
