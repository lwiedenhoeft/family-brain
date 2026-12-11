# Proposal

## Why

Technikaffine Eltern und Open-Source-Beitragende nutzen auf demselben Rechner oft bereits KI-Clients wie Claude Desktop, ChatGPT, Codex oder Cursor. Wettbewerber **Kinhold** zeigt, dass ein lokaler MCP-Server (Model Context Protocol) den Familien-Hub für genau diese Zielgruppe enorm aufwertet – ohne eine einzige Zeile Cloud-Infrastruktur. Da `@modelcontextprotocol/sdk` durch den Notion-Connector ohnehin bereits im Projekt liegt, lässt sich ein streng abgesicherter, standardmäßig deaktivierter lokaler MCP-Zugang schlank ergänzen, ohne nicht-technische Familien zu überfordern.

Meilenstein: **Später / v2 (Optionaler Power-User-Ausbau)** – nach Pilotphase und Kern-Erweiterungen; standardmäßig aus.

## What Changes

- **Opt-in lokaler MCP-Server (`127.0.0.1` only, standardmäßig aus):**
  - Läuft bei Aktivierung ausschließlich auf Loopback (`127.0.0.1`) im Main-Prozess, geschützt durch ein in `safeStorage` erzeugtes 256-Bit-Bearer-Token sowie strikte `Host`- und `Origin`-Prüfung (Schutz gegen DNS-Rebinding und Browser-Cross-Origin-Zugriffe).
  - **Nur-Lesen als Standard** (Wissen durchsuchen/lesen, offene Aufgaben, Listen/Essensplan sofern vorhanden, Kalendertermine lesen).
  - **Optionale lokale Schreibfreigabe** (separater Schalter, standardmäßig aus): erlaubt lokales Anlegen/Ändern von Notizen (immer mit `.history/`-Sicherung) und Aufgaben/Listeneinträgen (werden als `external = true` markiert, sodass Family Brains Chat sie als externe Inhalte behandelt).
  - **Harte Grenzen (nie über MCP):** Kein Schreiben in den Google Kalender, kein Zugriff auf Geheimnisse (`safeStorage`), Einstellungen, Uploads-Rohpfade oder Pfade außerhalb von `memory/`.
- **Zurückhaltende UI in den Einstellungen:**
  - Ein eingeklappter Bereich **„Lokaler MCP-Zugang (für Fortgeschrittene)“** am Ende der Einstellungsseite (keine eigene Navigationsseite, kein Hinweis für Standardnutzer).
  - Zeigt Status, Schalter für Aktivierung und Schreibrechte, einen Knopf **„Konfiguration kopieren“** (kopiert fertigen MCP-JSON-Block für Claude Desktop / Cursor / Codex) und **„Zugangsschlüssel erneuern“** (macht alte Konfigurationen sofort ungültig). Der Schlüssel wird nie dauerhaft im Klartext in der Oberfläche oder im Log angezeigt.

Nicht im Scope:
- Netzwerk- oder Internet-Freigabe des MCP-Servers (kein `0.0.0.0`, kein Tunnel, kein Fernzugriff vom Handy).
- Schreiben in externe Dienste (Google Kalender, E-Mail) über MCP.
- Eigenständige CLI-Binary oder Hintergrunddienst ohne laufende Family-Brain-App.

## Capabilities

### New Capabilities
- `local-mcp-server`: Optionaler, standardmäßig deaktivierter Loopback-MCP-Server mit `safeStorage`-Token, DNS-Rebinding-Schutz, getrenntem Lese-/Schreibmodus und Einhaltung aller Vault- und Freigabe-Invarianten.

### Modified Capabilities
- `app-settings`: Ergänzt persistente Opt-in-Einstellungen für den lokalen MCP-Zugang (standardmäßig aus) in einem klar abgetrennten Bereich für Fortgeschrittene.

## Impact

- **Main-Prozess:** Neues Modul `src/main/mcp-server/index.ts` auf Basis des bereits installierten `@modelcontextprotocol/sdk` (Server-Seite, Streamable HTTP über `node:http` auf `127.0.0.1`), angebunden an `vault`, `tasks`, `calendars` (nur lesend) sowie ggf. `checklists`/`meals`. Token-Ablage ausschließlich in `safeStorage` (`mcp-server-token`).
- **Shared / IPC:** Neue Felder in `src/shared/settings.ts` (`mcpServer: { enabled: boolean; allowWrites: boolean }`, keine DB-Migration nötig); IPC-Kanäle `mcpServer:status`, `mcpServer:copyConfig`, `mcpServer:rotateToken` (Token verlässt den Main-Prozess nie als Rückgabewert an den Renderer – `copyConfig` schreibt direkt via Electron `clipboard.writeText`).
- **Renderer (`settings-page.tsx`):** Eingeklappter, klar markierter Unterbereich „Für Fortgeschrittene“ am Ende der Einstellungen.
- **Datenschutz (`site/datenschutz.html`):** Kurzer Hinweis im Datenschutztext, dass der rein optionale, lokale MCP-Zugang (standardmäßig aus) nur lokal erreichbar ist und verbundene Dritt-Apps Daten gemäß deren eigenen Bedingungen verarbeiten.
