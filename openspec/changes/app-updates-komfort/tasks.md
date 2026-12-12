# Tasks

## 1. Shared-Vertrag, IPC & Tray-Neustart

- [ ] 1.1 `UpdateState` und erweiterten `UpdateStatus` in `src/shared/backup.ts` definieren (`supported`, `state`, `availableVersion`, `ready`, `progress`, `checkedAt`, `error`).
- [ ] 1.2 IPC-Kanäle `app:checkForUpdates`, `app:installUpdate` und Push-Abo `onUpdateStatus` (`app:updateChanged`) in `src/shared/ipc.ts`, `src/preload/index.ts` und im Bridge-Shape-Test (`e2e/smoke.spec.ts`) ergänzen.
- [ ] 1.3 Bestehenden `before-quit`-Tray-Schutz beim echten Update-Neustart prüfen; keinen Tray-Zustand vor dem Installationsversuch setzen.

## 2. Update-Zustandsmaschine im Main-Prozess

- [ ] 2.1 `src/main/updates.ts` auf testbare Factory `createUpdater(deps)` umbauen: Zustandsübergänge (`idle` → `checking` → `downloading` → `ready` / `up-to-date` / `error`), entprellter Prozent-Fortschritt, stille Hintergrund- vs. sichtbare manuelle Fehler, Single-Flight-Schutz, Ersetzen einer älteren geladenen Version durch ein noch neueres Release sowie `installNow()` mit `quitAndInstall(false, true)` ohne vorzeitiges Bereinigen. Den Schutz bis zum Ende des Download-Promises aufrechterhalten; beim Recheck dieselbe bereits bereite Version und Fehler ohne Verlust von `ready` behandeln.
- [ ] 2.2 `src/main/updates.ts` in `src/main/index.ts` verdrahten: Push-Weitergabe an `mainWindow?.webContents.send('app:updateChanged', status)`, Bereinigung erst beim tatsächlichen Beenden über die vorhandenen bzw. ergänzten Quit-Handler sowie optionaler Fake-Updater unter `!app.isPackaged && FAMILY_BRAIN_TEST_UPDATES === '1'`.
- [ ] 2.3 Unit-Tests `src/main/updates.test.ts` für alle Zustandsübergänge, Fortschritt, stille vs. manuelle Fehler, erneute Suche mit `update-available` derselben bereitliegenden Version, fehlgeschlagenem Recheck und gesperrtem Parallelaufruf während des Downloads, `!supported` im Dev-Build sowie fehlgeschlagenen Installationsstart mit weiterhin nutzbaren Diensten und Tray-Schutz.

## 3. Benachrichtigungs-Banner & Update-Buttons im Renderer

- [ ] 3.1 Globales, ruhiges Update-Banner und dezenten Versions-Indikator in `src/renderer/src/App.tsx` einbauen (abonniert `onUpdateStatus`, zeigt Ladefortschritt und „Update auf <Version> ist bereit.“ mit „Jetzt aktualisieren & neu starten“ und versionsbezogenem „Später“; fragt bei ungespeicherter Notiz vorher mit `ConfirmDialog`).
- [ ] 3.2 `src/renderer/src/features/backup-section.tsx` („Version und Updates“) ausbauen: aktueller Status/Fortschritt als `Badge`/Text, Button „Nach Updates suchen“, Button „Jetzt aktualisieren & neu starten“ bei bereitem Update, klarer Hinweis im Dev-Build (`!supported`).

## 4. E2E-Test & Abschlussprüfung

- [ ] 4.1 E2E-Test `e2e/updates.spec.ts` mit `FAMILY_BRAIN_TEST_UPDATES=1`: manueller Klick auf „Nach Updates suchen“, Erscheinen des globalen Update-Banners, Ausblenden mit „Später“ (Status bleibt in Einstellungen), erneutes Banner für eine andere Version in derselben Sitzung, Abfrage bei ungespeicherter Notiz und Auslösen von „Jetzt aktualisieren & neu starten“; `npm run typecheck`, `npm test`, `npm run test:e2e`.
