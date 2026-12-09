# Proposal

## Why

Das Family Brain soll von sich aus helfen: Einmal pro Woche fasst es zusammen, was ansteht – Termine, fällige Aufgaben, Engpässe. Weil es eine Desktop-App ist, muss es dafür im Hintergrund weiterlaufen, beim Anmelden starten und verpasste Termine nachholen.

Meilenstein: **M3 – Betrieb & Verteilung**.

## What Changes

- Tray-Symbol: Fenster schließen minimiert in den Tray; „Öffnen“ und „Beenden“ im Tray-Menü.
- Autostart beim Anmelden (abschaltbar in den Einstellungen).
- Scheduler im Hauptprozess mit `last_run`; beim Start werden verpasste Läufe nachgeholt.
- Wochenbriefing: Standard Sonntag 18:00 (einstellbar); die KI (Stufe „gründlich“) fasst Termine der nächsten 7 Tage, überfällige und anstehende Aufgaben zusammen. Ausgabe nur als Karte oben auf dem Dashboard, abhakbar.

**Nicht im Scope:** Briefing per E-Mail, System-Benachrichtigungen, weitere Jobs.

## Capabilities

### New Capabilities
- `background-run`: Tray, Weiterlaufen im Hintergrund und Autostart.
- `weekly-briefing`: Zeitgesteuertes Wochenbriefing mit Nachholen verpasster Läufe.

### Modified Capabilities

## Impact

- Neue Tabellen `jobs` und `briefings` (Migration); neue Einstellungen `briefing` und `autostart`.
- Neuer Prompt `resources/prompts/skills/wochenbriefing.md`; IPC `briefing:*`.
