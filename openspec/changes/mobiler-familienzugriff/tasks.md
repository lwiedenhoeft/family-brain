# Tasks

## 1. Pilotentscheidungen

- [x] 1.1 Datenschutz-Ausnahme (Notion der Familie, USA, Opt-in, Feldliste, Bestätigung unterwegs durch die Chat-App) in Projektbeschreibung und `AGENTS.md` (Produkt-Invarianten) eintragen; Text des Einrichtungshinweises festlegen.
- [x] 1.2 Mensch: In Claude auf dem Smartphone mit persönlichem Konto den Notion- und den Google-Kalender-Connector verbinden und an einer Test-Datenbank Lesen, Anlegen, Ändern und Abhaken prüfen; Ergebnis dokumentieren.
  - Ergebnis 2026-12-09 (Claude-App auf dem Smartphone, Desktop lief): Lesen, Anlegen, Ändern und Abhaken funktionieren; Termine liest Claude über seinen eigenen Google-Kalender-Connector. Am Desktop erschien eine in Claude angelegte Aufgabe erst mit dem nächsten Abgleich (bis zu 5 Minuten); seit PR #18 gleicht die App zusätzlich beim Fokussieren des Fensters ab. Der Google-Login am Desktop war nicht testbar, weil dem Dev-Build die OAuth-Client-Daten fehlen.
- [ ] 1.3 Mensch: Dasselbe in ChatGPT mit persönlichem Konto; App-Version, Kontoart und Einschränkungen festhalten. Bei fehlender Unterstützung die Abnahme als offen ausweisen.

## 2. Notion-Verbindung

- [x] 2.1 `@modelcontextprotocol/sdk` einbinden; OAuth gegen `mcp.notion.com` (Dynamic Client Registration, PKCE, Loopback, state, einmaliger Callback, Refresh, Widerruf) mit Tokens in safeStorage; Tests mit Fake-Autorisierungsserver.
- [x] 2.2 Adapter `notion/client.ts` für Datenbank anlegen, Zeilen lesen, Zeile anlegen/ändern/archivieren über die Notion-MCP-Werkzeuge; Tests gegen aufgezeichnete Antworten; unerwartete Formen → klarer Fehler.
- [x] 2.3 Schema-Prüfung der Datenbank vor jedem Lauf und „Spalten wiederherstellen“; Test mit umbenannter Spalte.

## 3. Abgleich

- [x] 3.1 Migration: `updated_at` an `tasks`, Tabelle `notion_links` (Seiten-ID, Aufgabe, Basisstand für den Abgleich, Herkunft Notion); `updated_at` bei jeder lokalen Änderung setzen; Test.
- [x] 3.2 Export: lokale neue/geänderte/erledigte/gelöschte Aufgaben nach Notion; Test mit Fake-Adapter.
- [x] 3.3 Import neuer Zeilen genau einmal (Zuordnung vor Rückmeldung speichern); Test mit Abbruch zwischen beiden Schritten.
- [x] 3.4 Import von Änderungen und „Erledigt“ inkl. Folgeaufgabe; Konfliktregel feldweise mit Hinweis; Tests.
- [x] 3.5 Prüfung mobiler Eingaben (Titel, Datum, Zuständigkeit, Wiederholung nur Anzeige) und Hinweisliste; archivierte Zeilen neu anlegen; Tests.
- [x] 3.6 Chat: Aufgaben aus Notion als externe Inhalte markieren, `aufgaben_auflisten` setzt die Markierung; Regressionstest mit Anweisung im Titel.
- [x] 3.7 Auslöser: Start, Scheduler-Tick alle 5 Minuten, entprellt nach lokalen Änderungen; ein Lauf zur Zeit; Test.

## 4. Desktop-Oberfläche

- [x] 4.1 Einstellungen „Mobiler Zugriff“: Hinweis mit Feldliste und Speicherort, Anmelden, Status (letzter Abgleich, Hinweise, Störungen), „Neu anmelden“; E2E mit Fake-Notion.
- [x] 4.2 „Mobilen Zugriff beenden“ mit Option „Kopie in Notion entfernen“; E2E.
- [x] 4.3 Einrichtungsanleitung für die Handys (Notion- und Google-Kalender-Connector in Claude/ChatGPT verbinden, Datenbank mit dem zweiten Elternteil teilen, Schreibfreigaben nicht dauerhaft erlauben) in `docs/`.

## 5. Geräteabnahme

- [ ] 5.1 Mensch: Claude über Mobilfunk mit ausgeschaltetem Desktop: Aufgaben lesen, anlegen, ändern, abhaken, Termine lesen; danach am Desktop einmalige Übernahme und Folgeaufgabe nachweisen.
- [ ] 5.2 Mensch: Den gleichen Ablauf in ChatGPT mit persönlichem Konto; Ergebnis und Einschränkungen festhalten.
