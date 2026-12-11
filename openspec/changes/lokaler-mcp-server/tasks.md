# Tasks

## 1. Einstellungen, Token-Verwaltung & Server-Kern

- [ ] 1.1 `mcpServer: { enabled: boolean; allowWrites: boolean; port: number | null }` zu `DEFAULT_SETTINGS` in `src/shared/settings.ts` hinzufügen und in `settings:update` validieren.
- [ ] 1.2 `src/main/mcp-server/index.ts` auf Basis von `@modelcontextprotocol/sdk` umsetzen: Bindung ausschließlich an `127.0.0.1`, `Host`- und `Origin`-Prüfung, `timingSafeEqual`-Bearer-Auth über `safeStorage` (`mcp-server-token`), sauberer Start/Stopp (inkl. `before-quit`).
- [ ] 1.3 MCP-Werkzeuge registrieren: Lese-Tools (`wissen_suchen`, `wissen_lesen`, `aufgaben_auflisten`, `termine_lesen`, optional `listen_auflisten`/`essensplan_lesen`) sowie bei `allowWrites` lokale Schreib-Tools (`notiz_anlegen`, `notiz_aendern` mit `.history/`, `aufgabe_anlegen` mit `external: true`, `aufgabe_erledigen`). Kein Kalender-Schreiben, keine Settings/Secrets.
- [ ] 1.4 Unit-Tests für `src/main/mcp-server/index.test.ts`: Loopback-Bindung, 401 ohne/mit falschem Token, 403 bei fremdem `Origin`/`Host`, Token-Rotation, Nur-Lesen-Sperre, `.history/`-Snapshot, `external: true`-Flag bei Aufgaben und Path-Traversal-Ablehnung.

## 2. IPC-Brücke & Einstellungs-UI

- [ ] 2.1 IPC-Kanäle `mcpServer:status`, `mcpServer:copyConfig` (schreibt direkt in `clipboard`, Token nie an Renderer) und `mcpServer:rotateToken` in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` und E2E-Bridge-Test ergänzen.
- [ ] 2.2 Eingeklappten Abschnitt „Für Fortgeschrittene: Lokaler MCP-Zugang“ in `src/renderer/src/features/settings-page.tsx` umsetzen (Schalter für Aktivierung und Schreibrechte, Status-Badge, „Konfiguration kopieren“, „Zugangsschlüssel erneuern“ mit `ConfirmDialog`, Datenschutz-Hinweis).

## 3. Datenschutz & Abschlussprüfung

- [ ] 3.1 `site/datenschutz.html` um den optionalen lokalen MCP-Zugang (standardmäßig aus, Hinweis auf Dritt-Apps) und `src/main/telemetry.test.ts` um Token-Scrubbing ergänzen.
- [ ] 3.2 E2E-Test für den eingeklappten Abschnitt, Aktivieren/Deaktivieren und Konfigurations-Kopie; `npm run typecheck`, `npm test`, `npm run test:e2e`.
