# Design

## Context

Nutzt Modellschicht, Aufgaben, Kalender. Motivation: siehe `proposal.md`.

## Decisions

### Fälligkeit als reine Funktion
`lastScheduledBefore(now, { weekday, time })` liefert den letzten geplanten Zeitpunkt ≤ now. Briefing ist fällig, wenn `lastRun < lastScheduledBefore(now)`. Das deckt Pünktlich und Nachholen (genau einmal) ab. Ein Timer prüft jede Minute; beim Start sofort. Keine Cron-Bibliothek.

### Tabellen
`jobs(name PK, last_run TEXT)`; `briefings(id PK, created_at, text NULL, error TEXT NULL, dismissed INTEGER)`. `last_run` wird auch bei Fehlern gesetzt (sonst Endlosschleife bei fehlendem Key); der Fehler steht im Briefing, „Jetzt erstellen“ startet manuell neu.

### Erzeugung
Stufe „gründlich“, `maxRetries: 0`, Prompt `wochenbriefing.md` mit JSON der Termine und Aufgaben. Kalenderfehler → nur Aufgaben, Hinweis im Prompt.

### Tray und Autostart
`Tray` mit `resources/icon.png`; `close` → `preventDefault` + `hide`, außer bei echtem Beenden (`app.isQuitting`). Autostart: Windows `app.setLoginItemSettings({ openAtLogin, args: ['--hidden'] })`; Linux `.desktop` in `~/.config/autostart` (Electron kann dort nichts). `--hidden` startet ohne Fenster. Im Entwicklungsmodus und in E2E-Tests wird nichts registriert.
